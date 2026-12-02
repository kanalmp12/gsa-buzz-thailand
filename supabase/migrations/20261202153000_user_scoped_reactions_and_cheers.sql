-- User-owned reactions and community cheers can run through the signed-in JWT.
-- Both wrappers derive the sender identity from auth.uid() instead of accepting it.
create or replace function public.save_reward_reaction_for_user(
  p_clip_id uuid,
  p_reaction text
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_uid uuid := (select auth.uid());
begin
  if actor_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_reaction is not null and p_reaction not in ('happy', 'love', 'support', 'fire', 'honey') then
    raise exception 'Invalid reaction' using errcode = '22023';
  end if;
  return public.save_reward_reaction(actor_uid, p_clip_id, p_reaction);
end;
$$;
revoke all on function public.save_reward_reaction_for_user(uuid, text) from public, anon;
grant execute on function public.save_reward_reaction_for_user(uuid, text) to authenticated;

create or replace function public.send_reward_cheers_for_user(p_targets uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_uid uuid := (select auth.uid());
begin
  if actor_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  return public.send_reward_cheers(actor_uid, coalesce(p_targets, '{}'::uuid[]));
end;
$$;
revoke all on function public.send_reward_cheers_for_user(uuid[]) from public, anon;
grant execute on function public.send_reward_cheers_for_user(uuid[]) to authenticated;

notify pgrst, 'reload schema';
