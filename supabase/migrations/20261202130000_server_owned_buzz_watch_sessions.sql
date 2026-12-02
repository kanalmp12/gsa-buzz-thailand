-- Make the minimum Buzz wait server-owned. The browser can keep its local
-- away-time indicator for UX, but it can no longer submit a claimed duration.
create table public.buzz_watch_sessions (
  session_id uuid primary key default gen_random_uuid(),
  uid uuid not null references public.users(uid) on delete cascade,
  clip_id uuid not null references public.clips(clip_id) on delete cascade,
  source text not null check (source in ('QUEUE', 'DIRECTORY')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  constraint buzz_watch_session_expiry check (expires_at > started_at)
);

create unique index buzz_watch_sessions_one_active_per_clip
  on public.buzz_watch_sessions(uid, clip_id)
  where consumed_at is null;

alter table public.buzz_watch_sessions enable row level security;
revoke all on public.buzz_watch_sessions from public, anon, authenticated;
grant select, insert, update on public.buzz_watch_sessions to service_role;

create function public.start_buzz_watch_session(
  p_clip_id uuid,
  p_source text default 'QUEUE'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_source text := upper(trim(coalesce(p_source, 'QUEUE')));
  v_session public.buzz_watch_sessions%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if v_source not in ('QUEUE', 'DIRECTORY') then raise exception 'Invalid support source'; end if;

  -- Serialize starts per member so concurrent taps cannot create extra sessions.
  perform 1 from public.users where uid = v_uid and gsa_id is not null for update;
  if not found then raise exception 'Please complete your GSA onboarding profile first'; end if;

  if not exists (
    select 1 from public.clips c
    where c.clip_id = p_clip_id
      and c.creator_uid <> v_uid
      and c.mission_week <= public.current_campaign_week()
  ) then raise exception 'Clip is unavailable for support'; end if;

  if exists (
    select 1 from public.supports s
    where s.clip_id = p_clip_id and s.supporter_uid = v_uid
  ) then raise exception 'You have already supported this clip'; end if;

  update public.buzz_watch_sessions
    set consumed_at = now()
    where uid = v_uid and clip_id = p_clip_id
      and consumed_at is null and expires_at <= now();

  select * into v_session from public.buzz_watch_sessions
    where uid = v_uid and clip_id = p_clip_id and consumed_at is null
    order by started_at desc limit 1 for update;

  if not found then
    insert into public.buzz_watch_sessions(uid, clip_id, source, started_at, expires_at)
      values (v_uid, p_clip_id, v_source, now(), now() + interval '30 minutes')
      returning * into v_session;
  end if;

  return jsonb_build_object(
    'session_id', v_session.session_id,
    'started_at', v_session.started_at,
    'expires_at', v_session.expires_at
  );
end;
$$;
revoke all on function public.start_buzz_watch_session(uuid, text) from public, anon, authenticated;
grant execute on function public.start_buzz_watch_session(uuid, text) to authenticated;

create function public.confirm_buzz_with_watch_session(
  p_clip_id uuid,
  p_kudos_message text,
  p_watch_session_id uuid,
  p_source text default 'QUEUE'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_session public.buzz_watch_sessions%rowtype;
  v_source text := upper(trim(coalesce(p_source, 'QUEUE')));
  v_elapsed integer;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;

  select * into v_session from public.buzz_watch_sessions
    where session_id = p_watch_session_id and uid = v_uid and clip_id = p_clip_id
    for update;
  if not found or v_session.consumed_at is not null then
    raise exception 'Watch session is invalid or already used';
  end if;
  if v_session.expires_at <= now() then raise exception 'Watch session expired; open the clip again'; end if;
  -- Attribute the support to the source captured when the server session began.
  -- A stale client tab cannot change that attribution or invalidate its session.
  v_source := v_session.source;

  v_elapsed := greatest(0, floor(extract(epoch from (now() - v_session.started_at)))::integer);
  if v_elapsed < 25 then raise exception 'Watch time incomplete: please wait at least 25 seconds'; end if;

  -- This routine still owns all support, score, and reward writes. Its old
  -- client-callable duration argument is now reached only through this check.
  v_result := public.confirm_buzz(p_clip_id, p_kudos_message, v_elapsed, v_source);
  update public.buzz_watch_sessions set consumed_at = now()
    where session_id = p_watch_session_id;
  return v_result;
end;
$$;
revoke all on function public.confirm_buzz_with_watch_session(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_buzz_with_watch_session(uuid, text, uuid, text) to authenticated;

-- The old RPC stays available during rollout so already-open production clients
-- keep working. A follow-up migration revokes it after the new app is live.
