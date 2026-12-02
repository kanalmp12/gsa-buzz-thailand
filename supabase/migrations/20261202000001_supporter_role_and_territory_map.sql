-- Supporter (Non-GSA) Mode & Universal Territory Map Visibility Migration
-- 1. Allows verified Campus Supporters (gsa_id IS NULL, verified university + nickname)
--    to watch and confirm Buzzes on GSA clips (+5 pts toward their university/province).
-- 2. Keeps clip submission strictly locked to verified GSA Batch 2 Ambassadors (gsa_id IS NOT NULL).
-- 3. Exposes both verified GSAs and Supporters in get_ambassador_directory_v2() so
--    Territory Map & Campus League scores are 100% universal across all browsers.

-- 1. Upgrade confirm_buzz to support both Verified GSAs (+10/+15) and Campus Supporters (+5)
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
  v_is_gsa boolean;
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
  IF NOT FOUND
     OR v_user.nickname IS NULL
     OR (v_user.gsa_id IS NULL AND (v_user.university IS NULL OR trim(v_user.university) = '')) THEN
    RAISE EXCEPTION 'Please complete your profile and select your university first.';
  END IF;

  v_is_gsa := (v_user.gsa_id IS NOT NULL AND v_user.gsa_id ~ '^GSATHB[0-9]{4}$');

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

  -- Fair role-weighted points:
  -- Verified GSA Ambassador = +10 standard / +15 retro
  -- Campus Supporter (Non-GSA) = +5 territory & campus cheer points
  v_is_retro := (v_clip.mission_week < v_current_week);
  IF v_is_gsa THEN
    v_buzz_more_awarded := CASE WHEN v_is_retro THEN 15 ELSE 10 END;
  ELSE
    v_buzz_more_awarded := 5;
  END IF;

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
      COALESCE(v_user.gsa_id, 'SUPPORTER'),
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

  UPDATE public.users
  SET
    daily_buzz_count = v_daily_count,
    last_buzz_date = v_today,
    weekly_buzz_earned = v_weekly_supports,
    total_supports_all_time = v_all_time_supports,
    weekly_buzz_more = COALESCE(weekly_buzz_more, 0) + v_buzz_more_awarded,
    season_buzz_more = COALESCE(season_buzz_more, 0) + v_buzz_more_awarded,
    updated_at = now()
  WHERE uid = v_uid
  RETURNING weekly_buzz_more, season_buzz_more
  INTO v_new_weekly_buzz_more, v_new_season_buzz_more;

  INSERT INTO public.weekly_stats (week_id, total_buzzes, total_clips)
  VALUES (v_week_id, 1, 0)
  ON CONFLICT (week_id)
  DO UPDATE SET
    total_buzzes = public.weekly_stats.total_buzzes + 1,
    updated_at = now();

  v_unlocked := CASE WHEN v_is_gsa THEN LEAST(3, 1 + (v_weekly_supports / 3)) ELSE 0 END;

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

GRANT EXECUTE ON FUNCTION public.confirm_buzz(uuid, text, integer, text) TO authenticated;

-- 2. Include Campus Supporters (university + nickname set) in public directory RPC
--    so Territory Map and Campus League calculations are 100% universal across all callers.
CREATE OR REPLACE FUNCTION public.get_ambassador_directory_v2()
RETURNS TABLE (
  uid uuid,
  gsa_id text,
  nickname text,
  university text,
  social_handle text,
  social_links jsonb,
  avatar_url text,
  total_supports_all_time integer
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.uid,
    u.gsa_id,
    u.nickname,
    u.university,
    u.social_handle,
    u.social_links,
    u.avatar_url,
    u.total_supports_all_time
  FROM public.users u
  WHERE u.gsa_id IS NOT NULL
     OR (u.university IS NOT NULL AND trim(u.university) <> '' AND u.nickname IS NOT NULL)
  ORDER BY COALESCE(u.university, '') ASC, COALESCE(u.nickname, '') ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_ambassador_directory_v2() TO anon, authenticated;
