-- GSA Buzz Migration:
-- 1. Remove legacy 6/day daily Buzz cap from confirm_buzz & get_my_wallet (truly unlimited daily grind)
-- 2. Allow authenticated users to read all public supports so peer reviews & unified DB scores sync across all devices
-- 3. Backfill users.daily_buzz_count / weekly_buzz_earned / total_supports_all_time from real supports rows

-- 1. Public community SELECT policy on supports (so peer reviews & cross-user scoring work even without service-role key)
DROP POLICY IF EXISTS supports_select_community ON public.supports;
CREATE POLICY supports_select_community ON public.supports
  FOR SELECT TO authenticated
  USING (true);

-- 2. Unlimited confirm_buzz RPC (zero daily cap, accurate counters)
CREATE OR REPLACE FUNCTION public.confirm_buzz(
  p_clip_id uuid,
  p_kudos_message text,
  p_watch_duration_sec integer DEFAULT 25,
  p_source text DEFAULT 'QUEUE'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.get_bangkok_week_id();
  v_today date := public.get_bangkok_date();
  v_current_week integer := public.get_current_campaign_week();
  v_msg text := trim(COALESCE(p_kudos_message, ''));
  v_watch_sec integer := GREATEST(0, COALESCE(p_watch_duration_sec, 0));
  v_source text := upper(trim(COALESCE(p_source, 'QUEUE')));
  v_user public.users%ROWTYPE;
  v_clip public.clips%ROWTYPE;
  v_daily_count integer;
  v_new_buzz integer;
  v_weekly_supports integer;
  v_all_time_supports integer;
  v_unlocked integer;
  v_is_retro boolean;
  v_buzz_more_awarded integer;
  v_new_weekly_buzz_more integer;
  v_new_season_buzz_more integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_watch_sec < 25 THEN
    RAISE EXCEPTION 'Watch time incomplete: please watch for at least 25 seconds.';
  END IF;

  IF v_source NOT IN ('QUEUE', 'DIRECTORY') THEN
    RAISE EXCEPTION 'Invalid support source.';
  END IF;

  IF char_length(v_msg) < 5 OR char_length(v_msg) > 280 THEN
    RAISE EXCEPTION 'Kudos message must be between 5 and 280 characters.';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid FOR UPDATE;
  IF NOT FOUND OR v_user.gsa_id IS NULL OR v_user.nickname IS NULL THEN
    RAISE EXCEPTION 'Please complete your GSA onboarding profile first.';
  END IF;

  SELECT * INTO v_clip FROM public.clips WHERE clip_id = p_clip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clip not found.';
  END IF;

  IF v_clip.mission_week > v_current_week THEN
    RAISE EXCEPTION 'This clip belongs to a future campaign week.';
  END IF;

  IF v_clip.creator_uid = v_uid THEN
    RAISE EXCEPTION 'You cannot support your own clip.';
  END IF;

  -- 1.5x Retro Multiplier: +15 Buzz More for backlog weeks (< currentWeek), +10 for currentWeek
  v_is_retro := (v_clip.mission_week < v_current_week);
  v_buzz_more_awarded := CASE WHEN v_is_retro THEN 15 ELSE 10 END;

  BEGIN
    INSERT INTO public.supports (
      clip_id,
      supporter_uid,
      supporter_name,
      supporter_gsa_id,
      supporter_university,
      creator_uid,
      week_id,
      kudos_message,
      source,
      watch_duration_sec,
      buzz_more_base,
      buzz_more_bonus,
      is_retro_support
    ) VALUES (
      p_clip_id,
      v_uid,
      v_user.nickname,
      v_user.gsa_id,
      v_user.university,
      v_clip.creator_uid,
      v_week_id,
      v_msg,
      v_source,
      v_watch_sec,
      v_buzz_more_awarded,
      0,
      v_is_retro
    );
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You have already supported this clip.';
  END;

  UPDATE public.clips
  SET buzz_count = buzz_count + 1
  WHERE clip_id = p_clip_id
  RETURNING buzz_count INTO v_new_buzz;

  -- Recalculate accurate uncapped counters directly from supports
  SELECT count(*)::integer INTO v_daily_count
  FROM public.supports s
  WHERE s.supporter_uid = v_uid
    AND (s.created_at AT TIME ZONE 'Asia/Bangkok')::date = v_today
    AND s.is_flagged_fake = false;

  SELECT count(*)::integer INTO v_weekly_supports
  FROM public.supports
  WHERE supporter_uid = v_uid
    AND week_id = v_week_id
    AND is_flagged_fake = false;

  SELECT count(*)::integer INTO v_all_time_supports
  FROM public.supports
  WHERE supporter_uid = v_uid
    AND is_flagged_fake = false;

  v_new_weekly_buzz_more := (
    CASE WHEN v_user.weekly_buzz_more_week_id = v_week_id THEN v_user.weekly_buzz_more ELSE 0 END
  ) + v_buzz_more_awarded;
  v_new_season_buzz_more := v_user.season_buzz_more + v_buzz_more_awarded;

  UPDATE public.users
  SET
    daily_buzz_count = v_daily_count,
    last_buzz_date = v_today,
    weekly_buzz_earned = v_weekly_supports,
    weekly_buzz_week_id = v_week_id,
    weekly_buzz_more = v_new_weekly_buzz_more,
    weekly_buzz_more_week_id = v_week_id,
    season_buzz_more = v_new_season_buzz_more,
    total_supports_all_time = GREATEST(total_supports_all_time + 1, v_all_time_supports),
    updated_at = now()
  WHERE uid = v_uid;

  INSERT INTO public.weekly_stats (week_id, total_buzzes, total_clips, updated_at)
  VALUES (v_week_id, 1, 0, now())
  ON CONFLICT (week_id) DO UPDATE
  SET total_buzzes = public.weekly_stats.total_buzzes + 1,
      updated_at = now();

  v_unlocked := 1
    + CASE WHEN v_weekly_supports >= 3 THEN 1 ELSE 0 END
    + CASE WHEN v_weekly_supports >= 6 THEN 1 ELSE 0 END;

  RETURN jsonb_build_object(
    'clip_id', p_clip_id,
    'buzz_count', v_new_buzz,
    'weekly_support_count', v_weekly_supports,
    'unlocked_tickets', v_unlocked,
    'daily_buzz_count', v_daily_count,
    'daily_buzz_limit', 9999,
    'buzz_more_awarded', v_buzz_more_awarded,
    'is_retro_bonus', v_is_retro,
    'weekly_buzz_more', v_new_weekly_buzz_more,
    'season_buzz_more', v_new_season_buzz_more
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_buzz(uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_buzz(uuid, text, integer, text) TO authenticated;

-- 3. Upgrade get_my_wallet to report daily_buzz_limit = 9999 and uncapped real counts
CREATE OR REPLACE FUNCTION public.get_my_wallet()
RETURNS TABLE (
  week_id text,
  bangkok_date date,
  current_campaign_week integer,
  daily_buzz_count integer,
  daily_buzz_limit integer,
  weekly_buzz_earned integer,
  weekly_honey_earned integer,
  honey_spendable integer,
  same_uni_honey_this_week integer,
  weekly_buzz_more integer,
  season_buzz_more integer,
  backlog_submitted_this_week integer,
  backlog_limit integer,
  backlog_unlocked boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.get_bangkok_week_id();
  v_today date := public.get_bangkok_date();
  v_campaign_week integer := public.get_current_campaign_week();
  v_user public.users%ROWTYPE;
  v_daily integer := 0;
  v_weekly_buzz integer := 0;
  v_weekly_honey integer := 0;
  v_same_uni_honey integer := 0;
  v_weekly_buzz_more integer := 0;
  v_backlog_submitted integer := 0;
  v_backlog_unlocked_count integer := 1;
BEGIN
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT
      v_week_id, v_today, v_campaign_week,
      0, 9999, 0, 0, 0, 0, 0, 0, 0, 3, true;
    RETURN;
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid;
  IF NOT FOUND THEN
    RETURN QUERY SELECT
      v_week_id, v_today, v_campaign_week,
      0, 9999, 0, 0, 0, 0, 0, 0, 0, 3, true;
    RETURN;
  END IF;

  SELECT count(*)::integer INTO v_daily
  FROM public.supports s
  WHERE s.supporter_uid = v_uid
    AND (s.created_at AT TIME ZONE 'Asia/Bangkok')::date = v_today
    AND s.is_flagged_fake = false;

  SELECT count(*)::integer INTO v_weekly_buzz
  FROM public.supports s
  WHERE s.supporter_uid = v_uid
    AND s.week_id = v_week_id
    AND s.is_flagged_fake = false;

  SELECT COALESCE(sum(s.honey_awarded), 0)::integer INTO v_weekly_honey
  FROM public.supports s
  WHERE s.supporter_uid = v_uid
    AND s.week_id = v_week_id
    AND s.honey_awarded > 0;

  SELECT COALESCE(sum(s.honey_awarded), 0)::integer INTO v_same_uni_honey
  FROM public.supports s
  JOIN public.clips c ON c.clip_id = s.clip_id
  WHERE s.supporter_uid = v_uid
    AND s.week_id = v_week_id
    AND s.honey_awarded > 0
    AND trim(COALESCE(v_user.university, '')) <> ''
    AND lower(trim(COALESCE(c.creator_university, ''))) = lower(trim(COALESCE(v_user.university, '')));

  SELECT COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus), 0)::integer INTO v_weekly_buzz_more
  FROM public.supports s
  WHERE s.supporter_uid = v_uid
    AND s.week_id = v_week_id
    AND s.is_flagged_fake = false;

  SELECT count(*)::integer INTO v_backlog_submitted
  FROM public.clips c
  WHERE c.creator_uid = v_uid
    AND c.week_id = v_week_id
    AND c.mission_week < v_campaign_week;

  v_backlog_unlocked_count := 1
    + CASE WHEN v_weekly_buzz >= 2 THEN 1 ELSE 0 END
    + CASE WHEN v_weekly_buzz >= 4 THEN 1 ELSE 0 END;

  RETURN QUERY SELECT
    v_week_id,
    v_today,
    v_campaign_week,
    v_daily,
    9999,
    v_weekly_buzz,
    v_weekly_honey,
    v_user.honey_spendable,
    v_same_uni_honey,
    GREATEST(
      v_weekly_buzz_more,
      CASE WHEN v_user.weekly_buzz_more_week_id = v_week_id THEN v_user.weekly_buzz_more ELSE 0 END
    ),
    v_user.season_buzz_more,
    v_backlog_submitted,
    3,
    (v_backlog_submitted < v_backlog_unlocked_count);
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_wallet() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_wallet() TO authenticated;

-- 4. One-time backfill so existing users' counters match real supports rows
UPDATE public.users u
SET
  daily_buzz_count = COALESCE((
    SELECT count(*)::integer FROM public.supports s
    WHERE s.supporter_uid = u.uid
      AND (s.created_at AT TIME ZONE 'Asia/Bangkok')::date = public.get_bangkok_date()
      AND s.is_flagged_fake = false
  ), 0),
  weekly_buzz_earned = COALESCE((
    SELECT count(*)::integer FROM public.supports s
    WHERE s.supporter_uid = u.uid
      AND s.week_id = public.get_bangkok_week_id()
      AND s.is_flagged_fake = false
  ), 0),
  total_supports_all_time = GREATEST(
    u.total_supports_all_time,
    COALESCE((
      SELECT count(*)::integer FROM public.supports s
      WHERE s.supporter_uid = u.uid
        AND s.is_flagged_fake = false
    ), 0)
  );
