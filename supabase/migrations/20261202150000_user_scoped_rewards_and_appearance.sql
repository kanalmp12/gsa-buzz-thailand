-- Keep user-owned reward actions working without the privileged service key.
-- The function never accepts a user id; it uses the authenticated JWT subject.
create or replace function public.account_reward_action_for_user(
  p_action text,
  p_request_id uuid default null,
  p_referral text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_uid uuid := (select auth.uid());
begin
  if actor_uid is null then
    return jsonb_build_object('error', 'UNAUTHORIZED');
  end if;
  if p_action not in (
    'status', 'check_in', 'daily_quest', 'claim_gifts', 'spin', 'use_vip',
    'pour_tree', 'story_share', 'referral'
  ) then
    return jsonb_build_object('error', 'UNKNOWN_ACTION');
  end if;

  return public.account_reward_action(actor_uid, p_action, p_request_id, p_referral);
end;
$$;
revoke all on function public.account_reward_action_for_user(text, uuid, text) from public, anon;
grant execute on function public.account_reward_action_for_user(text, uuid, text) to authenticated;

-- Profile frame persistence is limited to the caller and rechecks unlocks in SQL.
create or replace function public.save_my_avatar_frame(p_frame text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_uid uuid := (select auth.uid());
  member public.users%rowtype;
  legacy jsonb;
  next_meta jsonb;
  wallet record;
  gacha_badges text[] := '{}'::text[];
  total_supports integer := 0;
  weekly_supports integer := 0;
  retro_supports integer := 0;
  daily_supports integer := 0;
  referral_count integer := 0;
  dethroned_count integer := 0;
  feedback_count integer := 0;
  story_days integer := 0;
  founding_seat integer := 0;
  max_video_links integer := 0;
  max_clip_buzz integer := 0;
  retro_clips integer := 0;
  has_spotlight boolean := false;
  has_campus_rank boolean := false;
  has_personal_rank boolean := false;
  base_badges integer := 0;
  unlocked_badges integer := 0;
  honey_total integer := 0;
  frame_unlocked boolean := false;
  current_week text;
begin
  if actor_uid is null then
    return jsonb_build_object('error', 'UNAUTHORIZED');
  end if;
  if p_frame not in (
    'none', 'founding-100', 'throne-sovereign', 'squad-recruiter', 'story-halo',
    'bee-hive', 'comment-spark', 'campus-crest', 'streak-flame', 'honey-royal',
    'emerald-tree', 'grand-crown', 'legend-prism'
  ) then
    return jsonb_build_object('error', 'UNKNOWN_FRAME');
  end if;

  select * into member
  from public.users
  where uid = actor_uid and gsa_id is not null
  for update;
  if not found then
    return jsonb_build_object('error', 'NO_PROFILE');
  end if;

  select value into legacy
  from jsonb_array_elements(
    case when jsonb_typeof(member.social_links) = 'array' then member.social_links else '[]'::jsonb end
  ) as entry(value)
  where value->>'platform' = '_gsa_meta'
  limit 1;
  legacy := coalesce(legacy, '{"platform":"_gsa_meta"}'::jsonb);

  select * into wallet from public.get_my_wallet();
  current_week := wallet.week_id;
  select coalesce(ra.gacha_badges, '{}'::text[])
  into gacha_badges
  from public.reward_accounts ra
  where ra.uid = actor_uid;
  gacha_badges := coalesce(gacha_badges, '{}'::text[]);

  select
    count(*)::integer,
    count(*) filter (where s.week_id = current_week)::integer,
    count(*) filter (where s.is_retro_support)::integer,
    count(*) filter (
      where s.created_at >= ((now() at time zone 'Asia/Bangkok')::date::timestamp at time zone 'Asia/Bangkok')
    )::integer
  into total_supports, weekly_supports, retro_supports, daily_supports
  from public.supports s
  where s.supporter_uid = actor_uid and not s.is_flagged_fake;

  select count(*)::integer into referral_count
  from public.users invited
  where invited.gsa_id is not null
    and exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(invited.social_links) = 'array' then invited.social_links else '[]'::jsonb end
      ) as entry(value)
      where entry.value->>'platform' = '_gsa_meta'
        and entry.value->>'referredBy' = member.gsa_id
    );

  select count(*)::integer into dethroned_count
  from public.reward_events re
  where re.uid = actor_uid and re.id like 'dethrone:%';

  select count(*)::integer into feedback_count
  from public.system_feedback sf
  where sf.user_uid = actor_uid;

  story_days := case
    when jsonb_typeof(legacy->'storyShareDays') = 'array'
      then jsonb_array_length(legacy->'storyShareDays')
    else 0
  end;

  select count(*)::integer + 1 into founding_seat
  from public.users earlier
  where earlier.gsa_id is not null
    and (earlier.created_at < member.created_at or (earlier.created_at = member.created_at and earlier.uid < actor_uid));

  select
    coalesce(max(case
      when jsonb_typeof(c.video_links) = 'array' then jsonb_array_length(c.video_links)
      else 1
    end), 0)::integer,
    coalesce(max(c.buzz_count), 0)::integer,
    count(*) filter (where c.mission_week < wallet.current_campaign_week)::integer,
    coalesce(bool_or(c.spotlight_expires_at > now()), false)
  into max_video_links, max_clip_buzz, retro_clips, has_spotlight
  from public.clips c
  where c.creator_uid = actor_uid;

  select exists (
    select 1 from public.get_university_rankings(current_week) ranking
    where ranking.is_my_university and ranking.rank = 1
  ) into has_campus_rank;
  select exists (
    select 1 from public.get_weekly_boss_leaderboard(current_week) ranking
    where ranking.uid = actor_uid and ranking.rank <= 3
  ) into has_personal_rank;

  honey_total := greatest(coalesce(wallet.weekly_honey_earned, 0), coalesce(wallet.honey_spendable, 0));

  -- Match the live non-meta achievement thresholds used by the frame picker.
  base_badges :=
    (case when greatest(coalesce(member.total_supports_all_time, 0), total_supports, weekly_supports) >= 1 then 1 else 0 end) +
    (case when coalesce(wallet.daily_buzz_count, 0) >= 6 then 1 else 0 end) +
    (case when coalesce(wallet.daily_buzz_count, 0) >= 15 then 1 else 0 end) +
    (case when dethroned_count >= 1 then 1 else 0 end) +
    (case when referral_count >= 3 then 1 else 0 end) +
    (case when greatest(retro_supports, coalesce(wallet.backlog_submitted_this_week, 0)) >= 5 then 1 else 0 end) +
    (case when weekly_supports >= 6 then 1 else 0 end) +
    (case when greatest(retro_clips, coalesce(wallet.backlog_submitted_this_week, 0)) >= 1 then 1 else 0 end) +
    (case when coalesce(wallet.backlog_submitted_this_week, 0) >= 3 then 1 else 0 end) +
    (case when max_video_links >= 3 then 1 else 0 end) +
    (case when max_clip_buzz >= 5 then 1 else 0 end) +
    (case when max_clip_buzz >= 15 then 1 else 0 end) +
    (case when max_clip_buzz >= 30 then 1 else 0 end) +
    (case when honey_total >= 1 then 1 else 0 end) +
    (case when has_spotlight or honey_total >= 5 then 1 else 0 end) +
    (case when coalesce(wallet.weekly_honey_earned, 0) >= 15 then 1 else 0 end) +
    (case when coalesce(wallet.weekly_buzz_more, 0) >= 150 then 1 else 0 end) +
    (case when coalesce(wallet.season_buzz_more, 0) >= 500 then 1 else 0 end) +
    (case when greatest(coalesce(member.total_supports_all_time, 0), weekly_supports) >= 50 then 1 else 0 end) +
    (case when feedback_count >= 1 then 1 else 0 end) +
    (case when 'gacha_golden_bee' = any(gacha_badges) then 1 else 0 end) +
    (case when 'gacha_luck_god' = any(gacha_badges) then 1 else 0 end);
  unlocked_badges := base_badges
    + (case when base_badges >= 5 then 1 else 0 end)
    + (case when base_badges >= 10 then 1 else 0 end);

  frame_unlocked := case p_frame
    when 'none' then true
    when 'founding-100' then founding_seat <= 100 and greatest(coalesce(member.total_supports_all_time, 0), total_supports) >= 3
    when 'throne-sovereign' then has_campus_rank or has_personal_rank
    when 'squad-recruiter' then referral_count >= 2
    when 'story-halo' then story_days >= 1
    when 'bee-hive' then greatest(coalesce(member.total_supports_all_time, 0), total_supports) >= 5
    when 'comment-spark' then greatest(coalesce(member.total_supports_all_time, 0), total_supports) >= 15
    when 'campus-crest' then referral_count >= 3 or unlocked_badges >= 3
    when 'streak-flame' then coalesce((select ra.streak_count from public.reward_accounts ra where ra.uid = actor_uid), 0) >= 7
    when 'honey-royal' then honey_total >= 5 or greatest(coalesce(member.total_supports_all_time, 0), total_supports) >= 30
    when 'emerald-tree' then greatest(coalesce(member.total_supports_all_time, 0), total_supports) >= 50
    when 'grand-crown' then greatest(coalesce(member.total_supports_all_time, 0), total_supports) >= 75 or unlocked_badges >= 7
    when 'legend-prism' then greatest(coalesce(member.total_supports_all_time, 0), total_supports) >= 100 or unlocked_badges >= 9
    else false
  end;

  if not frame_unlocked then
    return jsonb_build_object('error', 'FRAME_LOCKED');
  end if;

  next_meta := jsonb_set(legacy, '{equippedFrame}', to_jsonb(p_frame), true);
  update public.users
  set social_links = (
    select coalesce(jsonb_agg(value), '[]'::jsonb)
    from jsonb_array_elements(
      case when jsonb_typeof(member.social_links) = 'array' then member.social_links else '[]'::jsonb end
    ) as entry(value)
    where value->>'platform' is distinct from '_gsa_meta'
  ) || jsonb_build_array(next_meta),
  updated_at = now()
  where uid = actor_uid;

  return jsonb_build_object('ok', true, 'frame', p_frame);
end;
$$;
revoke all on function public.save_my_avatar_frame(text) from public, anon;
grant execute on function public.save_my_avatar_frame(text) to authenticated;

notify pgrst, 'reload schema';
