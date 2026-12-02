-- Campus Supporter Mode & Live 77-Province + Global Outpost Territory Map Migration
-- Compatible with server-owned watch sessions (20261202130000) & revoked direct confirm_buzz (20261202131127):
-- 1. Upgrades start_buzz_watch_session() to allow both Verified GSA Batch 2 Ambassadors
--    AND verified Campus Supporters (gsa_id IS NULL, verified university + nickname).
-- 2. Upgrades confirm_buzz() (still strictly internal/service_role — called only by
--    confirm_buzz_with_watch_session after 25s server-owned wait!) to award +5 territory pts
--    to Campus Supporters and +10/+15 to Verified GSAs.
-- 3. Upgrades get_ambassador_directory_v2() to include Completed Campus Supporters so
--    Territory Map & Campus League scores stay 100% symmetric across all clients.

CREATE OR REPLACE FUNCTION public.start_buzz_watch_session(
  p_clip_id uuid,
  p_source text DEFAULT 'QUEUE'
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_source text := upper(trim(coalesce(p_source, 'QUEUE')));
  v_session public.buzz_watch_sessions%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF v_source NOT IN ('QUEUE', 'DIRECTORY') THEN RAISE EXCEPTION 'Invalid support source'; END IF;

  -- Serialize starts per member; allow Verified GSAs OR Completed Campus Supporters.
  PERFORM 1 FROM public.users
  WHERE uid = v_uid
    AND (
      gsa_id IS NOT NULL
      OR (nullif(trim(coalesce(nickname, '')), '') IS NOT NULL
          AND nullif(trim(coalesce(university, '')), '') IS NOT NULL)
    )
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Please complete your profile and select your university first'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.clips c
    WHERE c.clip_id = p_clip_id
      AND c.creator_uid <> v_uid
      AND c.mission_week <= public.current_campaign_week()
  ) THEN RAISE EXCEPTION 'Clip is unavailable for support'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.supports s
    WHERE s.clip_id = p_clip_id AND s.supporter_uid = v_uid
  ) THEN RAISE EXCEPTION 'You have already supported this clip'; END IF;

  UPDATE public.buzz_watch_sessions
    SET consumed_at = now()
    WHERE uid = v_uid AND clip_id = p_clip_id
      AND consumed_at IS NULL AND expires_at <= now();

  SELECT * INTO v_session FROM public.buzz_watch_sessions
    WHERE uid = v_uid AND clip_id = p_clip_id AND consumed_at IS NULL
    ORDER BY started_at DESC LIMIT 1 FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.buzz_watch_sessions(uid, clip_id, source, started_at, expires_at)
      VALUES (v_uid, p_clip_id, v_source, now(), now() + interval '30 minutes')
      RETURNING * INTO v_session;
  END IF;

  RETURN jsonb_build_object(
    'session_id', v_session.session_id,
    'started_at', v_session.started_at,
    'expires_at', v_session.expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.start_buzz_watch_session(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_buzz_watch_session(uuid, text) TO authenticated;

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
  v_week_id text := public.current_bangkok_week_id();
  v_today date := public.current_bangkok_date();
  v_current_week integer := public.current_campaign_week();
  v_msg text := trim(coalesce(p_kudos_message, ''));
  v_watch_sec integer := greatest(0, coalesce(p_watch_duration_sec, 0));
  v_source text := upper(trim(coalesce(p_source, 'QUEUE')));
  v_user public.users%rowtype;
  v_clip public.clips%rowtype;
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
     OR nullif(trim(coalesce(v_user.nickname, '')), '') IS NULL
     OR (v_user.gsa_id IS NULL AND nullif(trim(coalesce(v_user.university, '')), '') IS NULL) THEN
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

  -- Fair role-weighted scoring:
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
      coalesce(v_user.gsa_id, 'SUPPORTER'),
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

  v_new_weekly_buzz_more := (
    CASE WHEN v_user.weekly_buzz_more_week_id = v_week_id THEN coalesce(v_user.weekly_buzz_more, 0) ELSE 0 END
  ) + v_buzz_more_awarded;
  v_new_season_buzz_more := coalesce(v_user.season_buzz_more, 0) + v_buzz_more_awarded;

  UPDATE public.users
  SET
    daily_buzz_count = v_daily_count,
    last_buzz_date = v_today,
    weekly_buzz_earned = v_weekly_supports,
    weekly_buzz_week_id = v_week_id,
    weekly_buzz_more = v_new_weekly_buzz_more,
    weekly_buzz_more_week_id = v_week_id,
    season_buzz_more = v_new_season_buzz_more,
    total_supports_all_time = greatest(coalesce(total_supports_all_time, 0) + 1, v_all_time_supports),
    updated_at = now()
  WHERE uid = v_uid;

  INSERT INTO public.weekly_stats (week_id, total_buzzes, total_clips, updated_at)
  VALUES (v_week_id, 1, 0, now())
  ON CONFLICT (week_id)
  DO UPDATE SET
    total_buzzes = public.weekly_stats.total_buzzes + 1,
    updated_at = now();

  v_unlocked := CASE WHEN v_is_gsa THEN least(3, 1 + (v_weekly_supports / 3)) ELSE 0 END;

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

-- Keep legacy direct confirm_buzz revoked from authenticated clients!
-- It is reached ONLY via confirm_buzz_with_watch_session() (25s server-enforced).
REVOKE ALL ON FUNCTION public.confirm_buzz(uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_buzz(uuid, text, integer, text) TO service_role;

-- Expose both Verified GSAs and Completed Campus Supporters symmetrically to Territory Map & Campus League.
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
     OR (nullif(trim(coalesce(u.university, '')), '') IS NOT NULL
         AND nullif(trim(coalesce(u.nickname, '')), '') IS NOT NULL)
  ORDER BY coalesce(u.university, '') ASC, coalesce(u.nickname, '') ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_ambassador_directory_v2() TO anon, authenticated;
