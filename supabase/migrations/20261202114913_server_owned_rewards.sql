-- Reward balances and claims are written in database transactions.
create table public.reward_accounts (
  uid uuid primary key references public.users(uid) on delete cascade,
  last_check_in date,
  streak_count integer not null default 0 check (streak_count >= 0),
  free_spins integer not null default 0 check (free_spins >= 0),
  boost_remaining integer not null default 0 check (boost_remaining >= 0),
  vip_tickets integer not null default 0 check (vip_tickets >= 0),
  gacha_badges text[] not null default '{}'
);
create table public.reward_gifts (
  uid uuid not null references public.users(uid) on delete cascade,
  id text not null,
  source text not null check (source in ('DAILY_QUEST', 'ACHIEVEMENT', 'SHADOW_CLAIM')),
  points integer not null check (points >= 0),
  free_spins integer not null default 0 check (free_spins >= 0),
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  claimed_at timestamptz,
  primary key (uid, id)
);
create table public.reward_events (
  uid uuid not null references public.users(uid) on delete cascade,
  id text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (uid, id)
);
alter table public.reward_accounts enable row level security;
alter table public.reward_gifts enable row level security;
alter table public.reward_events enable row level security;
revoke all on public.reward_accounts, public.reward_gifts, public.reward_events from public, anon, authenticated;
grant select, insert, update on public.reward_accounts, public.reward_gifts, public.reward_events to service_role;
grant select, insert, update on public.user_bonus_points to service_role;

alter table public.supports add column if not exists creator_read_at timestamptz;
alter table public.clips add column if not exists reward_vip_remaining integer check (reward_vip_remaining >= 0);
alter table public.clips add column if not exists shadow_claimed_at timestamptz;
create index if not exists supports_unread_creator_week_idx
  on public.supports (creator_uid, week_id) where creator_read_at is null;

create function public.mark_inbox_read(p_ids uuid[]) returns uuid[]
language sql security definer set search_path = '' as $$
  with marked as (
    update public.supports
      set creator_read_at = coalesce(creator_read_at, now())
    where creator_uid = (select auth.uid()) and support_id = any(p_ids)
    returning support_id
  )
  select coalesce(array_agg(support_id), '{}'::uuid[]) from marked;
$$;
revoke all on function public.mark_inbox_read(uuid[]) from public, anon, authenticated;
grant execute on function public.mark_inbox_read(uuid[]) to authenticated;

create function public.account_reward_action(p_uid uuid, p_action text, p_request_id uuid default null, p_referral text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  account public.reward_accounts%rowtype;
  member public.users%rowtype;
  legacy jsonb;
  today date := (now() at time zone 'Asia/Bangkok')::date;
  start_today timestamptz := (today::timestamp at time zone 'Asia/Bangkok');
  event_id text;
  event_result jsonb := '{}';
  active_gifts jsonb;
  points_awarded integer := 0;
  gift_count integer;
  spins_added integer;
  cost integer;
  roll double precision;
  prize text;
  badge text;
  next_streak integer;
  old_spent integer;
  support_count integer;
  kindness_done boolean;
  updated_meta jsonb;
  previous_poured integer;
  earned_power integer;
begin
  select * into member from public.users where uid = p_uid and gsa_id is not null for update;
  if not found then return jsonb_build_object('error', 'NO_PROFILE'); end if;
  select value into legacy
    from jsonb_array_elements(case when jsonb_typeof(member.social_links) = 'array' then member.social_links else '[]'::jsonb end)
    where value->>'platform' = '_gsa_meta' limit 1;

  insert into public.reward_accounts(uid, last_check_in, streak_count)
  values (p_uid,
    case when legacy->>'lastCheckInDate' in (today::text, (today-1)::text)
      then (legacy->>'lastCheckInDate')::date end,
    case when legacy->>'streakCount' ~ '^[0-9]{1,4}$'
      then (legacy->>'streakCount')::integer else 0 end
  ) on conflict (uid) do nothing;
  select * into account from public.reward_accounts where uid = p_uid for update;
  legacy := coalesce(legacy, '{"platform":"_gsa_meta"}'::jsonb);
  updated_meta := legacy;
  select count(*)::integer into support_count from public.supports
    where supporter_uid = p_uid and created_at >= start_today and not is_flagged_fake;
  kindness_done := exists(select 1 from public.supports
    where creator_uid = p_uid and rewarded_at >= start_today and honey_awarded > 0)
    or exists(select 1 from jsonb_array_elements(
      case when jsonb_typeof(legacy->'cheersSent') = 'array' then legacy->'cheersSent' else '[]'::jsonb end
    ) as cheer where cheer->>'date' = today::text and cheer->'uids' <> '[]'::jsonb);

  if p_action = 'check_in' then
    if account.last_check_in is distinct from today then
      next_streak := case when account.last_check_in = today - 1 then account.streak_count + 1 else 1 end;
      points_awarded := case when next_streak >= 7 then 50 when next_streak >= 3 then 25 else 10 end;
      update public.reward_accounts set last_check_in = today, streak_count = next_streak where uid = p_uid returning * into account;
    end if;
    event_result := jsonb_build_object('checkedIn', points_awarded > 0, 'pointsAwarded', points_awarded);
  elsif p_action = 'daily_quest' then
    if account.last_check_in is distinct from today or support_count < 2 or not kindness_done then
      return jsonb_build_object('error', 'QUEST_INCOMPLETE');
    end if;
    if legacy->>'dailyQuestClaimDate' = today::text then
      return jsonb_build_object('error', 'QUEST_ALREADY_QUEUED');
    end if;
    insert into public.reward_gifts(uid, id, source, points, free_spins)
    values (p_uid, 'daily-quest-' || today::text, 'DAILY_QUEST', 30, 1)
    on conflict do nothing;
    event_result := jsonb_build_object('queued', found, 'points', 30, 'freeSpins', 1);
  elsif p_action = 'claim_gifts' then
    with claimed as (
      update public.reward_gifts set claimed_at = now()
      where uid = p_uid and claimed_at is null and expires_at > now()
      returning points, free_spins
    )
    select count(*)::integer, coalesce(sum(points), 0)::integer, coalesce(sum(free_spins), 0)::integer
      into gift_count, points_awarded, spins_added from claimed;
    update public.reward_accounts set free_spins = free_spins + spins_added where uid = p_uid returning * into account;
    event_result := jsonb_build_object('claimedCount', gift_count, 'totalPoints', points_awarded, 'totalFreeSpins', spins_added);
  elsif p_action = 'spin' then
    if p_request_id is null then return jsonb_build_object('error', 'MISSING_REQUEST_ID'); end if;
    event_id := 'gacha:' || p_request_id::text;
    select result into event_result from public.reward_events where uid = p_uid and id = event_id;
    if not found then
      cost := case when account.free_spins > 0 then 0 else 2 end;
      old_spent := case when legacy->>'gachaHoneySpent' ~ '^[0-9]{1,5}$' then (legacy->>'gachaHoneySpent')::integer else 0 end;
      if cost > 0 and member.honey_spendable - old_spent < cost then
        return jsonb_build_object('error', 'INSUFFICIENT_FUNDS');
      end if;
      roll := random() * 100;
      prize := case when roll < 40 then 'pts_20' when roll < 65 then 'pts_50'
        when roll < 80 then 'boost_2x' when roll < 90 then 'vip_pin_5' else 'legendary_badge' end;
      points_awarded := case prize when 'pts_20' then 20 when 'pts_50' then 50 when 'legendary_badge' then 40 else 0 end;
      if prize = 'legendary_badge' then
        badge := case when not ('gacha_golden_bee' = any(account.gacha_badges)) then 'gacha_golden_bee'
          when not ('gacha_luck_god' = any(account.gacha_badges)) then 'gacha_luck_god'
          when random() < 0.5 then 'gacha_golden_bee' else 'gacha_luck_god' end;
      end if;
      if cost > 0 then
        update public.users set honey_spendable = honey_spendable - cost, updated_at = now() where uid = p_uid returning * into member;
      end if;
      update public.reward_accounts set
        free_spins = free_spins - case when cost = 0 then 1 else 0 end,
        boost_remaining = boost_remaining + case when prize = 'boost_2x' then 3 else 0 end,
        vip_tickets = vip_tickets + case when prize = 'vip_pin_5' then 1 else 0 end,
        gacha_badges = case when badge is not null and not (badge = any(gacha_badges))
          then array_append(gacha_badges, badge) else gacha_badges end
        where uid = p_uid returning * into account;
      event_result := jsonb_build_object('prizeId', prize, 'badgeId', badge, 'honeyCost', cost,
        'usedFreeSpin', cost = 0, 'pointsAwarded', points_awarded);
      insert into public.reward_events(uid, id, result) values (p_uid, event_id, event_result);
    end if;
  elsif p_action = 'pour_tree' then
    previous_poured := case when legacy->>'treeFertilizerPoured' ~ '^[0-9]{1,8}$'
      then (legacy->>'treeFertilizerPoured')::integer else 0 end;
    select greatest(member.weekly_buzz_more, member.season_buzz_more, count(*)::integer * 10,
      coalesce(sum(greatest(10, buzz_more_base) + buzz_more_bonus), 0)::integer +
      coalesce((select points from public.user_bonus_points where uid = p_uid), 0))
      into earned_power from public.supports where supporter_uid = p_uid and not is_flagged_fake;
    earned_power := greatest(previous_poured, earned_power);
    updated_meta := jsonb_set(updated_meta, '{treeFertilizerPoured}', to_jsonb(earned_power));
    event_result := jsonb_build_object('poured', earned_power, 'added', earned_power - previous_poured);
  elsif p_action = 'use_vip' then
    perform pg_advisory_xact_lock(41208621);
    if account.vip_tickets = 0 then return jsonb_build_object('error', 'NO_VIP_TICKET'); end if;
    if exists (select 1 from public.clips where spotlight_expires_at > now()) then
      return jsonb_build_object('error', 'PIN_OCCUPIED');
    end if;
    update public.clips set reward_vip_remaining = 5, spotlight_expires_at = now() + interval '30 days'
      where clip_id = p_request_id and creator_uid = p_uid and week_id = public.current_bangkok_week_id();
    if not found then return jsonb_build_object('error', 'CLIP_UNAVAILABLE'); end if;
    update public.reward_accounts set vip_tickets = vip_tickets - 1 where uid = p_uid returning * into account;
  elsif p_action = 'story_share' then
    event_id := 'story:' || today::text;
    if not coalesce((legacy->'storyShareDays') ? today::text, false) then
      insert into public.reward_events(uid, id, result) values (p_uid, event_id, '{}') on conflict do nothing;
      if found then
        points_awarded := 10;
        updated_meta := jsonb_set(updated_meta, '{storyShareDays}',
          (case when jsonb_typeof(legacy->'storyShareDays') = 'array' then legacy->'storyShareDays' else '[]'::jsonb end) || to_jsonb(today));
      end if;
    end if;
    event_result := jsonb_build_object('pointsAwarded', points_awarded);
  elsif p_action = 'referral' then
    if p_referral is null or p_referral = member.gsa_id or not exists (
      select from public.users where gsa_id = p_referral
    ) then return jsonb_build_object('error', 'INVALID_REFERRAL'); end if;
    if nullif(legacy->>'referredBy', '') is null then
      insert into public.reward_events(uid, id, result) values (p_uid, 'referral', '{}') on conflict do nothing;
      if found then
        points_awarded := 30;
        updated_meta := updated_meta || jsonb_build_object('referredBy', p_referral, 'referredDate', today);
      end if;
    end if;
    event_result := jsonb_build_object('pointsAwarded', points_awarded);
  elsif p_action <> 'status' then
    return jsonb_build_object('error', 'UNKNOWN_ACTION');
  end if;

  if updated_meta is distinct from legacy then
    update public.users set social_links = (
      select coalesce(jsonb_agg(value), '[]'::jsonb) from jsonb_array_elements(
        case when jsonb_typeof(member.social_links) = 'array' then member.social_links else '[]'::jsonb end
      ) where value->>'platform' is distinct from '_gsa_meta'
    ) || jsonb_build_array(updated_meta), updated_at = now() where uid = p_uid;
  end if;

  if points_awarded > 0 then
    insert into public.user_bonus_points(uid, points)
    values (p_uid, points_awarded + case when legacy->>'bonusPoints' ~ '^[0-9]{1,8}$' then (legacy->>'bonusPoints')::integer else 0 end)
    on conflict (uid) do update set
      points = greatest(public.user_bonus_points.points, excluded.points - points_awarded) + points_awarded,
      updated_at = now();
  end if;

  select coalesce(jsonb_agg(to_jsonb(g) - 'uid' order by created_at desc), '[]'::jsonb) into active_gifts
    from public.reward_gifts g where uid = p_uid and expires_at > now() and claimed_at is null;
  return event_result || jsonb_build_object(
    'gifts', active_gifts, 'lastCheckIn', account.last_check_in, 'streakCount', account.streak_count,
    'freeSpins', account.free_spins, 'boostRemaining', account.boost_remaining,
    'vipTickets', account.vip_tickets, 'gachaBadgeIds', account.gacha_badges,
    'today', today, 'dailySupportCount', support_count, 'kindnessDone', kindness_done,
    'storyClaimedToday', coalesce((updated_meta->'storyShareDays') ? today::text, false),
    'dailyBoxClaimed', coalesce(legacy->>'dailyQuestClaimDate' = today::text, false) or exists (
      select 1 from public.reward_gifts where uid = p_uid and id = 'daily-quest-' || today::text
    )
  );
end;
$$;
revoke all on function public.account_reward_action(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.account_reward_action(uuid, text, uuid, text) to service_role;

create function public.apply_support_rewards() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  boost_points integer;
  day_start timestamptz := (date_trunc('day', new.created_at at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok');
  prior_leader uuid;
  prior_leader_count bigint;
  new_leader_count bigint;
begin
  update public.clips set reward_vip_remaining = reward_vip_remaining - 1,
    spotlight_expires_at = case when reward_vip_remaining = 1 then null else spotlight_expires_at end
    where clip_id = new.clip_id and reward_vip_remaining > 0 and spotlight_expires_at > now();
  update public.reward_accounts set boost_remaining = boost_remaining - 1
    where uid = new.supporter_uid and boost_remaining > 0;
  if found then
    boost_points := greatest(10, new.buzz_more_base);
    insert into public.user_bonus_points(uid, points) values (new.supporter_uid, boost_points)
      on conflict (uid) do update set points = public.user_bonus_points.points + boost_points, updated_at = now();
  end if;
  select supporter_uid, count(*) into prior_leader, prior_leader_count
    from public.supports where created_at >= day_start and created_at < day_start + interval '1 day'
      and not is_flagged_fake and support_id <> new.support_id
    group by supporter_uid order by count(*) desc, min(created_at), supporter_uid limit 1;
  if prior_leader is not null and prior_leader <> new.supporter_uid then
    select count(*) into new_leader_count from public.supports where supporter_uid = new.supporter_uid
      and created_at >= day_start and created_at < day_start + interval '1 day' and not is_flagged_fake;
    if new_leader_count > prior_leader_count then
      insert into public.reward_events(uid, id, result)
        values (new.supporter_uid, 'dethrone:' || new.support_id::text, '{}') on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.apply_support_rewards() from public, anon, authenticated;
create trigger apply_support_rewards after insert on public.supports
  for each row execute function public.apply_support_rewards();

create function public.initialize_spotlight_rewards() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.spotlight_expires_at > now() and new.spotlight_expires_at is distinct from old.spotlight_expires_at
    and new.reward_vip_remaining is not distinct from old.reward_vip_remaining then
    new.reward_vip_remaining := 10;
  end if;
  return new;
end;
$$;
create trigger initialize_spotlight_rewards before update of spotlight_expires_at on public.clips
  for each row execute function public.initialize_spotlight_rewards();

create function public.publish_shadow_boost(p_clip jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  clip uuid;
  member uuid := (p_clip->>'creator_uid')::uuid;
begin
  insert into public.clips(creator_uid, creator_name, creator_gsa_id, creator_university, week_id,
    mission_number, platform, video_url, normalized_url, help_prompt, buzz_count)
  values (member, p_clip->>'creator_name', p_clip->>'creator_gsa_id', p_clip->>'creator_university',
    left(p_clip->>'week_id', 30) || '-' || left(md5(p_clip->>'normalized_url'), 10),
    1, p_clip->>'platform', p_clip->>'video_url', p_clip->>'normalized_url', p_clip->>'help_prompt', 1)
  returning clip_id into clip;
  insert into public.user_bonus_points(uid, points) values (member, 20)
    on conflict (uid) do update set points = public.user_bonus_points.points + 20, updated_at = now();
  return clip;
end;
$$;
revoke all on function public.publish_shadow_boost(jsonb) from public, anon, authenticated;
grant execute on function public.publish_shadow_boost(jsonb) to service_role;

create function public.claim_shadow_boost(p_uid uuid, p_slug text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  member public.users%rowtype;
  candidate public.clips%rowtype;
  transferred_count integer := 0;
  transferred_buzzes integer := 0;
begin
  select * into member from public.users where uid = p_uid and gsa_id is not null for update;
  if not found then return jsonb_build_object('count', 0, 'buzzes', 0); end if;
  for candidate in select * from public.clips
    where shadow_claimed_at is null and creator_uid <> p_uid and help_prompt like '[SHADOW:v1|%'
      and lower(split_part(help_prompt, '|', 2)) = p_slug
      and upper(split_part(help_prompt, '|', 6)) = member.gsa_id
    order by clip_id for update
  loop
    update public.clips set creator_uid = p_uid, creator_name = coalesce(member.nickname, member.gsa_id),
      creator_gsa_id = member.gsa_id, creator_university = coalesce(member.university, 'GSA Thailand'),
      week_id = 'SHADOW-CLAIM-' || candidate.clip_id::text, shadow_claimed_at = now()
      where clip_id = candidate.clip_id;
    update public.supports set creator_uid = p_uid, creator_read_at = null
      where clip_id = candidate.clip_id and supporter_uid <> p_uid;
    transferred_count := transferred_count + 1;
    transferred_buzzes := transferred_buzzes + candidate.buzz_count;
  end loop;
  if transferred_count > 0 then
    insert into public.reward_gifts(uid, id, source, points, details)
    values (p_uid, 'shadow-claim-' || p_slug, 'SHADOW_CLAIM', 25,
      '{"titleTh":"โบนัสรับคลิปที่เพื่อนช่วยดัน","titleEn":"Shadow Boost claim bonus"}')
    on conflict do nothing;
  end if;
  return jsonb_build_object('count', transferred_count, 'buzzes', transferred_buzzes);
end;
$$;
revoke all on function public.claim_shadow_boost(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_shadow_boost(uuid, text) to service_role;

create function public.save_reward_reaction(p_uid uuid, p_clip_id uuid, p_reaction text)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  today text := to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM-DD');
  event_id text := 'reaction:' || p_clip_id::text;
  awarded integer := 0;
begin
  perform 1 from public.users where uid = p_uid and gsa_id is not null for update;
  if not found then raise exception 'Verified profile required'; end if;
  if p_reaction is null then
    delete from public.clip_reactions where uid = p_uid and clip_id = p_clip_id;
    return 0;
  end if;
  if exists (select 1 from public.clip_reactions where uid = p_uid and clip_id = p_clip_id) then
    insert into public.reward_events(uid, id, result) values (p_uid, event_id, '{}') on conflict do nothing;
  end if;
  insert into public.clip_reactions(clip_id, uid, reaction) values (p_clip_id, p_uid, p_reaction)
    on conflict (clip_id, uid) do update set reaction = excluded.reaction;
  if (select count(*) from public.reward_events where uid = p_uid and id like 'reaction:%' and result->>'awardedDay' = today) < 5 then
    insert into public.reward_events(uid, id, result) values (p_uid, event_id, jsonb_build_object('awardedDay', today)) on conflict do nothing;
    if found then
      awarded := 2;
      insert into public.user_bonus_points(uid, points) values (p_uid, awarded)
        on conflict (uid) do update set points = public.user_bonus_points.points + awarded, updated_at = now();
    end if;
  else
    insert into public.reward_events(uid, id, result) values (p_uid, event_id, '{}') on conflict do nothing;
  end if;
  return awarded;
end;
$$;
revoke all on function public.save_reward_reaction(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.save_reward_reaction(uuid, uuid, text) to service_role;

-- Keep existing settled totals when authority moves to the database.
insert into public.user_bonus_points(uid, points)
select users.uid, (meta.value->>'bonusPoints')::integer
from public.users
cross join lateral (
  select value from jsonb_array_elements(
    case when jsonb_typeof(users.social_links) = 'array' then users.social_links else '[]'::jsonb end
  ) where value->>'platform' = '_gsa_meta' limit 1
) meta
where meta.value->>'bonusPoints' ~ '^[0-9]{1,8}$'
on conflict (uid) do update set points = greatest(public.user_bonus_points.points, excluded.points);

-- Carry forward server-recorded gacha spending without charging it again on each device.
update public.users as member
set honey_spendable = greatest(0, member.honey_spendable - previous.spent),
    social_links = previous.links
from (
  select uid, sum(case when value->>'platform' = '_gsa_meta' and value->>'gachaHoneySpent' ~ '^[0-9]{1,5}$'
      then (value->>'gachaHoneySpent')::integer else 0 end)::integer as spent,
    jsonb_agg(case when value->>'platform' = '_gsa_meta' then value - 'gachaHoneySpent' else value end) as links
  from public.users cross join lateral jsonb_array_elements(case when jsonb_typeof(social_links) = 'array' then social_links else '[]'::jsonb end)
  group by uid
) previous
where previous.uid = member.uid and previous.spent > 0;

-- Recover reactions written to server profile metadata by older deployments.
insert into public.clip_reactions(clip_id, uid, reaction)
select clips.clip_id, member.uid, item.value
from public.users member
cross join lateral jsonb_array_elements(case when jsonb_typeof(member.social_links) = 'array' then member.social_links else '[]'::jsonb end) meta
cross join lateral jsonb_each_text(case when jsonb_typeof(meta.value->'reactions') = 'object' then meta.value->'reactions' else '{}'::jsonb end) item
join public.clips on clips.clip_id::text = item.key
where meta.value->>'platform' = '_gsa_meta' and item.value in ('happy','love','support','fire','honey')
on conflict (clip_id, uid) do nothing;

create function public.guard_account_rewards() returns trigger
language plpgsql set search_path = '' as $$
declare
  old_meta jsonb := '{}';
  new_meta jsonb := '{}';
  reward_key text;
  old_value jsonb;
  new_value jsonb;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if (tg_op = 'INSERT' and new.gsa_id is not null) or
    (tg_op = 'UPDATE' and new.gsa_id is distinct from old.gsa_id) then
    raise insufficient_privilege using message = 'GSA identity must be verified by the server';
  end if;
  if tg_op = 'UPDATE' then
    select value into old_meta from jsonb_array_elements(
      case when jsonb_typeof(old.social_links) = 'array' then old.social_links else '[]'::jsonb end
    ) where value->>'platform' = '_gsa_meta' limit 1;
  end if;
  select value into new_meta from jsonb_array_elements(
    case when jsonb_typeof(new.social_links) = 'array' then new.social_links else '[]'::jsonb end
  ) where value->>'platform' = '_gsa_meta' limit 1;
  foreach reward_key in array array['bonusPoints', 'bonusPointsByDevice', 'claimedAchievementIds',
    'gachaHoneySpent', 'storyShareDays', 'dailyQuestClaimDate', 'referredBy', 'referredDate',
    'treeFertilizerPoured', 'streakCount', 'lastCheckInDate', 'cheersSent', 'identityVerifiedAt']
  loop
    old_value := old_meta->reward_key;
    new_value := new_meta->reward_key;
    if old_value in ('null'::jsonb, '0'::jsonb, '[]'::jsonb, '{}'::jsonb) then old_value := null; end if;
    if new_value in ('null'::jsonb, '0'::jsonb, '[]'::jsonb, '{}'::jsonb) then new_value := null; end if;
    if old_value is distinct from new_value then
      raise insufficient_privilege using message = 'Reward progress must be written by the server';
    end if;
  end loop;
  return new;
end;
$$;
create trigger guard_account_rewards before insert or update of gsa_id, social_links on public.users
  for each row execute function public.guard_account_rewards();

create function public.send_reward_cheers(p_uid uuid, p_targets uuid[]) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  links jsonb;
  meta jsonb;
  today text := to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM-DD');
  days jsonb;
  today_uids text[];
  new_uids text[];
  awarded integer;
begin
  select social_links into links from public.users where uid = p_uid and gsa_id is not null for update;
  if not found then raise exception 'Verified profile required'; end if;
  links := case when jsonb_typeof(links) = 'array' then links else '[]'::jsonb end;
  select value into meta from jsonb_array_elements(links) where value->>'platform' = '_gsa_meta' limit 1;
  meta := coalesce(meta, '{"platform":"_gsa_meta"}'::jsonb);
  days := case when jsonb_typeof(meta->'cheersSent') = 'array' then meta->'cheersSent' else '[]'::jsonb end;
  select coalesce(array_agg(recipient.value), '{}'::text[]) into today_uids
    from jsonb_array_elements(days) day_entry cross join lateral jsonb_array_elements_text(
      case when jsonb_typeof(day_entry.value->'uids') = 'array' then day_entry.value->'uids' else '[]'::jsonb end
    ) recipient where day_entry.value->>'date' = today;
  select coalesce(array_agg(uid::text), '{}'::text[]) into new_uids from public.users
    where gsa_id is not null and uid = any(p_targets) and uid <> p_uid and not (uid::text = any(today_uids));
  awarded := 5 * least(cardinality(new_uids), greatest(0, 5 - cardinality(today_uids)));
  today_uids := today_uids || new_uids;
  if cardinality(new_uids) > 0 then
    meta := jsonb_set(meta, '{cheersSent}', jsonb_build_array(jsonb_build_object('date', today, 'uids', today_uids)) || (
      select coalesce(jsonb_agg(day_entry), '[]'::jsonb) from (select value as day_entry from jsonb_array_elements(days)
      where value->>'date' <> today order by value->>'date' desc limit 6) recent
    ));
    update public.users set social_links = (
      select coalesce(jsonb_agg(value), '[]'::jsonb) from jsonb_array_elements(links)
      where value->>'platform' is distinct from '_gsa_meta'
    ) || jsonb_build_array(meta), updated_at = now() where uid = p_uid;
    if awarded > 0 then
      insert into public.user_bonus_points(uid, points) values (p_uid, awarded)
        on conflict (uid) do update set points = public.user_bonus_points.points + awarded, updated_at = now();
    end if;
  end if;
  return jsonb_build_object('ok', true, 'newlyCheeredCount', cardinality(new_uids), 'senderPointsAwarded', awarded,
    'recipientPointsEach', 3, 'cheeredTodayUids', today_uids,
    'totalBonusPoints', coalesce((select points from public.user_bonus_points where uid = p_uid), 0));
end;
$$;
revoke all on function public.send_reward_cheers(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.send_reward_cheers(uuid, uuid[]) to service_role;
