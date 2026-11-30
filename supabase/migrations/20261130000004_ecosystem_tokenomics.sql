-- GSA Buzz Migration 004: Dual-Currency Tokenomics (Buzz & Honey),
-- 4-Wave Feed Progression, 4-Layer Anti-Collusion Guardrails,
-- 15-Minute Spotlight Burn, Weekly Boss & University Rankings.
-- Timezone standard: Asia/Bangkok (UTC+7)

-- 1. Bangkok Current Date Helper
CREATE OR REPLACE FUNCTION public.current_bangkok_date()
RETURNS date
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (now() AT TIME ZONE 'Asia/Bangkok')::date;
$$;

-- 2. Evolve public.users with Dual-Currency Wallet Balances
-- Note: Tokenomics columns are NEVER writable directly by `authenticated` role;
-- they are mutated exclusively by SECURITY DEFINER RPCs.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS daily_buzz_count integer NOT NULL DEFAULT 0 CHECK (daily_buzz_count >= 0),
  ADD COLUMN IF NOT EXISTS last_buzz_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Bangkok')::date,
  ADD COLUMN IF NOT EXISTS weekly_buzz_earned integer NOT NULL DEFAULT 0 CHECK (weekly_buzz_earned >= 0),
  ADD COLUMN IF NOT EXISTS weekly_buzz_week_id text,
  ADD COLUMN IF NOT EXISTS weekly_honey_earned integer NOT NULL DEFAULT 0 CHECK (weekly_honey_earned >= 0),
  ADD COLUMN IF NOT EXISTS weekly_honey_week_id text,
  ADD COLUMN IF NOT EXISTS honey_spendable integer NOT NULL DEFAULT 0 CHECK (honey_spendable >= 0);

-- Backfill current-week buzz counters for existing users
WITH wk AS (
  SELECT public.current_bangkok_week_id() AS week_id,
         public.current_bangkok_date() AS today_bkk
),
weekly_counts AS (
  SELECT s.supporter_uid,
         count(*)::integer AS wk_cnt,
         count(*) FILTER (
           WHERE (s.created_at AT TIME ZONE 'Asia/Bangkok')::date = wk.today_bkk
         )::integer AS day_cnt
  FROM public.supports s
  CROSS JOIN wk
  WHERE s.week_id = wk.week_id
  GROUP BY s.supporter_uid
)
UPDATE public.users u
SET
  weekly_buzz_earned = wc.wk_cnt,
  weekly_buzz_week_id = (SELECT week_id FROM wk),
  daily_buzz_count = LEAST(wc.day_cnt, 6),
  last_buzz_date = (SELECT today_bkk FROM wk)
FROM weekly_counts wc
WHERE u.uid = wc.supporter_uid;

-- 3. Evolve public.clips (maps to `missions` in ecosystem.md)
ALTER TABLE public.clips
  ADD COLUMN IF NOT EXISTS help_prompt text NOT NULL DEFAULT '' CHECK (char_length(help_prompt) <= 150),
  ADD COLUMN IF NOT EXISTS best_feedback_remaining smallint NOT NULL DEFAULT 1 CHECK (best_feedback_remaining >= 0 AND best_feedback_remaining <= 1),
  ADD COLUMN IF NOT EXISTS helpful_tip_remaining smallint NOT NULL DEFAULT 2 CHECK (helpful_tip_remaining >= 0 AND helpful_tip_remaining <= 2),
  ADD COLUMN IF NOT EXISTS spotlight_expires_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_clips_spotlight_active
  ON public.clips (week_id, spotlight_expires_at DESC)
  WHERE spotlight_expires_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_clips_wave_trending
  ON public.clips (week_id, buzz_count DESC, created_at ASC);

-- 4. Evolve public.supports (maps to `buzz_logs` in ecosystem.md)
ALTER TABLE public.supports
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'QUEUE' CHECK (source IN ('QUEUE', 'DIRECTORY')),
  ADD COLUMN IF NOT EXISTS watch_duration_sec integer NOT NULL DEFAULT 25 CHECK (watch_duration_sec >= 0),
  ADD COLUMN IF NOT EXISTS reward_type text NOT NULL DEFAULT 'NONE' CHECK (reward_type IN ('NONE', 'BEST_FEEDBACK', 'HELPFUL_TIP', 'THANK_YOU')),
  ADD COLUMN IF NOT EXISTS honey_awarded integer NOT NULL DEFAULT 0 CHECK (honey_awarded >= 0),
  ADD COLUMN IF NOT EXISTS is_flagged_fake boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS flagged_at timestamptz,
  ADD COLUMN IF NOT EXISTS rewarded_at timestamptz,
  ADD COLUMN IF NOT EXISTS supporter_university text;

-- Backfill supporter_university for existing supports
UPDATE public.supports s
SET supporter_university = u.university
FROM public.users u
WHERE s.supporter_uid = u.uid
  AND s.supporter_university IS NULL;

CREATE INDEX IF NOT EXISTS idx_supports_honey_pair
  ON public.supports (week_id, creator_uid, supporter_uid)
  WHERE honey_awarded > 0;

CREATE INDEX IF NOT EXISTS idx_supports_supporter_honey_week
  ON public.supports (supporter_uid, week_id)
  WHERE honey_awarded > 0;

-- Keep supporter_university fresh when profile changes
CREATE OR REPLACE FUNCTION public.sync_profile_denormalized()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.nickname IS DISTINCT FROM OLD.nickname OR NEW.university IS DISTINCT FROM OLD.university THEN
    UPDATE public.clips
    SET
      creator_name = COALESCE(NEW.nickname, creator_name),
      creator_university = COALESCE(NEW.university, creator_university)
    WHERE creator_uid = NEW.uid;

    UPDATE public.supports
    SET
      supporter_name = COALESCE(NEW.nickname, supporter_name),
      supporter_university = COALESCE(NEW.university, supporter_university)
    WHERE supporter_uid = NEW.uid;
  END IF;
  RETURN NEW;
END;
$$;

-- 5. Helper RPC: Get Caller Wallet with Automatic Bangkok Daily/Weekly Reset Check
CREATE OR REPLACE FUNCTION public.get_my_wallet()
RETURNS TABLE (
  week_id text,
  bangkok_date date,
  daily_buzz_count integer,
  daily_buzz_limit integer,
  weekly_buzz_earned integer,
  weekly_honey_earned integer,
  honey_spendable integer,
  same_uni_honey_this_week integer
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
  v_today date := public.current_bangkok_date();
  v_user public.users%ROWTYPE;
  v_daily integer := 0;
  v_weekly_buzz integer := 0;
  v_weekly_honey integer := 0;
  v_same_uni_honey integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid;
  IF NOT FOUND THEN
    RETURN QUERY SELECT v_week_id, v_today, 0, 6, 0, 0, 0, 0;
    RETURN;
  END IF;

  -- Authoritative daily buzz count from supports table in Asia/Bangkok date
  SELECT count(*)::integer INTO v_daily
  FROM public.supports s
  WHERE s.supporter_uid = v_uid
    AND (s.created_at AT TIME ZONE 'Asia/Bangkok')::date = v_today;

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

  RETURN QUERY SELECT
    v_week_id,
    v_today,
    v_daily,
    6,
    v_weekly_buzz,
    v_weekly_honey,
    v_user.honey_spendable,
    v_same_uni_honey;
END;
$$;

-- 6. Update submit_clip_multi to support help_prompt (up to 150 chars)
-- Drop old 2-arg signature safely or add 3-arg overload with default
CREATE OR REPLACE FUNCTION public.submit_clip_multi(
  p_video_urls text[],
  p_mission_number smallint,
  p_help_prompt text DEFAULT ''
)
RETURNS public.clips
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_user public.users%ROWTYPE;
  v_week_id text := public.current_bangkok_week_id();
  v_prompt text := trim(COALESCE(p_help_prompt, ''));
  v_raw text;
  v_url text;
  v_norm text;
  v_host text;
  v_path text;
  v_query text;
  v_platform text;
  v_first_url text := NULL;
  v_first_norm text := NULL;
  v_first_platform text := NULL;
  v_links jsonb := '[]'::jsonb;
  v_norms text[] := '{}';
  v_support_count integer;
  v_unlocked integer;
  v_submitted_count integer;
  v_inserted public.clips%ROWTYPE;
  v_item jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_mission_number NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'Mission number must be 1, 2, or 3';
  END IF;

  IF char_length(v_prompt) > 150 THEN
    RAISE EXCEPTION 'Help prompt must be 150 characters or fewer.';
  END IF;

  IF p_video_urls IS NULL OR array_length(p_video_urls, 1) IS NULL OR array_length(p_video_urls, 1) < 1 THEN
    RAISE EXCEPTION 'Please provide at least one video URL.';
  END IF;

  IF array_length(p_video_urls, 1) > 4 THEN
    RAISE EXCEPTION 'You can attach up to 4 platform links per mission.';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid FOR UPDATE;
  IF NOT FOUND OR v_user.gsa_id IS NULL OR v_user.nickname IS NULL OR v_user.university IS NULL THEN
    RAISE EXCEPTION 'Please complete your GSA onboarding profile before submitting a mission link.';
  END IF;

  SELECT count(*)::integer INTO v_support_count
  FROM public.supports
  WHERE supporter_uid = v_uid
    AND week_id = v_week_id
    AND is_flagged_fake = false;

  v_unlocked := 1
    + CASE WHEN v_support_count >= 3 THEN 1 ELSE 0 END
    + CASE WHEN v_support_count >= 6 THEN 1 ELSE 0 END;

  SELECT count(*)::integer INTO v_submitted_count
  FROM public.clips
  WHERE creator_uid = v_uid AND week_id = v_week_id;

  IF v_submitted_count >= v_unlocked THEN
    RAISE EXCEPTION 'Ticket locked: support more peers this week to unlock your next mission slot.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.clips
    WHERE creator_uid = v_uid AND week_id = v_week_id AND mission_number = p_mission_number
  ) THEN
    RAISE EXCEPTION 'Mission #% has already been submitted this week.', p_mission_number;
  END IF;

  FOREACH v_raw IN ARRAY p_video_urls
  LOOP
    v_url := trim(COALESCE(v_raw, ''));
    IF v_url = '' THEN
      CONTINUE;
    END IF;

    IF v_url !~* '^https?://[^\s/$.?#].[^\s]*$' THEN
      RAISE EXCEPTION 'Please enter valid video URLs starting with https://';
    END IF;

    v_host := lower(regexp_replace(regexp_replace(v_url, '^https?://(www\.|m\.)?', '', 'i'), '[/?#].*$', ''));
    v_path := regexp_replace(regexp_replace(v_url, '^https?://[^/?#]+', '', 'i'), '[?#].*$', '');
    v_path := regexp_replace(v_path, '/+$', '');
    IF v_url ~ '\?' THEN
      v_query := regexp_replace(regexp_replace(v_url, '^[^?]*\?', ''), '#.*$', '');
    ELSE
      v_query := '';
    END IF;

    IF v_host LIKE '%youtube.com' AND v_path = '/watch' AND v_query ~ '(^|&)v=[^&]+' THEN
      v_norm := v_host || v_path || '?' || substring(v_query FROM 'v=[^&]+');
    ELSE
      v_norm := v_host || v_path;
    END IF;

    IF v_host LIKE '%tiktok.com%' THEN
      v_platform := 'TIKTOK';
    ELSIF v_host LIKE '%instagram.com%' THEN
      v_platform := 'REELS';
    ELSIF v_host LIKE '%youtube.com%' OR v_host LIKE '%youtu.be%' THEN
      v_platform := 'SHORTS';
    ELSE
      v_platform := 'OTHER';
    END IF;

    IF v_norm = ANY(v_norms) THEN
      RAISE EXCEPTION 'Duplicate video link in submission.';
    END IF;

    IF EXISTS (SELECT 1 FROM public.clip_urls cu WHERE cu.normalized_url = v_norm)
       OR EXISTS (SELECT 1 FROM public.clips c WHERE c.normalized_url = v_norm) THEN
      RAISE EXCEPTION 'This video URL has already been submitted to GSA Buzz.';
    END IF;

    v_norms := array_append(v_norms, v_norm);
    IF v_first_url IS NULL THEN
      v_first_url := v_url;
      v_first_norm := v_norm;
      v_first_platform := v_platform;
    END IF;

    v_links := v_links || jsonb_build_array(
      jsonb_build_object(
        'platform', v_platform,
        'url', v_url,
        'normalized_url', v_norm
      )
    );
  END LOOP;

  IF v_first_url IS NULL THEN
    RAISE EXCEPTION 'Please provide at least one valid video URL.';
  END IF;

  BEGIN
    INSERT INTO public.clips (
      creator_uid,
      creator_name,
      creator_gsa_id,
      creator_university,
      week_id,
      mission_number,
      platform,
      video_url,
      normalized_url,
      video_links,
      help_prompt,
      best_feedback_remaining,
      helpful_tip_remaining
    ) VALUES (
      v_uid,
      v_user.nickname,
      v_user.gsa_id,
      v_user.university,
      v_week_id,
      p_mission_number,
      v_first_platform,
      v_first_url,
      v_first_norm,
      v_links,
      v_prompt,
      1,
      2
    )
    RETURNING * INTO v_inserted;

    FOR v_item IN SELECT * FROM jsonb_array_elements(v_links)
    LOOP
      INSERT INTO public.clip_urls (normalized_url, clip_id, platform, video_url)
      VALUES (
        v_item->>'normalized_url',
        v_inserted.clip_id,
        v_item->>'platform',
        v_item->>'url'
      );
    END LOOP;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'This video URL has already been submitted to GSA Buzz.';
  END;

  INSERT INTO public.weekly_stats (week_id, total_buzzes, total_clips, updated_at)
  VALUES (v_week_id, 0, 1, now())
  ON CONFLICT (week_id) DO UPDATE
  SET total_clips = public.weekly_stats.total_clips + 1,
      updated_at = now();

  RETURN v_inserted;
END;
$$;

-- Remove old 2-arg submit_clip_multi to avoid PostgREST overload ambiguity
DROP FUNCTION IF EXISTS public.submit_clip_multi(text[], smallint);

CREATE OR REPLACE FUNCTION public.submit_clip(
  p_video_url text,
  p_mission_number smallint
)
RETURNS public.clips
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN public.submit_clip_multi(ARRAY[p_video_url], p_mission_number, '');
END;
$$;

-- 7. Upgrade Smart 3-Card Buzz Queue:
--    Wave 1 (0-4) Priority -> Cross-University Discovery First -> Least Buzz & Oldest First
CREATE OR REPLACE FUNCTION public.get_buzz_queue(
  p_exclude_ids uuid[] DEFAULT '{}',
  p_soft_cap integer DEFAULT 5,
  p_limit integer DEFAULT 3
)
RETURNS SETOF public.clips
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
  v_cap integer := GREATEST(COALESCE(p_soft_cap, 5), 1);
  v_lim integer := LEAST(GREATEST(COALESCE(p_limit, 3), 1), 10);
  v_my_uni text := '';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(trim(COALESCE(u.university, ''))) INTO v_my_uni
  FROM public.users u
  WHERE u.uid = v_uid;

  RETURN QUERY
  SELECT c.*
  FROM public.clips c
  WHERE c.week_id = v_week_id
    AND c.creator_uid <> v_uid
    AND NOT (c.clip_id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
    AND NOT EXISTS (
      SELECT 1
      FROM public.supports s
      WHERE s.clip_id = c.clip_id
        AND s.supporter_uid = v_uid
    )
  ORDER BY
    -- Wave 1 (0-4 Buzz) always takes top priority ("Zero Left Behind")
    (c.buzz_count >= v_cap) ASC,
    -- Cross-University Discovery: prioritize ambassadors from OTHER universities first
    (v_my_uni <> '' AND lower(trim(COALESCE(c.creator_university, ''))) = v_my_uni) ASC,
    -- Within the same wave & cross-uni bucket, least supported & oldest first
    c.buzz_count ASC,
    c.created_at ASC
  LIMIT v_lim;
END;
$$;

-- 8. 4-Wave Feed Progression RPC (Wave 1: 0-4, Wave 2: 5-14, Wave 3: 15-29, Wave 4: 30+ Hall of Buzz)
CREATE OR REPLACE FUNCTION public.get_wave_feed(
  p_wave integer DEFAULT NULL,
  p_limit integer DEFAULT 12
)
RETURNS TABLE (
  clip_id uuid,
  creator_uid uuid,
  creator_name text,
  creator_gsa_id text,
  creator_university text,
  week_id text,
  mission_number smallint,
  platform text,
  video_url text,
  normalized_url text,
  video_links jsonb,
  buzz_count integer,
  help_prompt text,
  best_feedback_remaining smallint,
  helpful_tip_remaining smallint,
  spotlight_expires_at timestamptz,
  created_at timestamptz,
  wave_number integer,
  is_supported_by_me boolean,
  is_own_clip boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
  v_lim integer := LEAST(GREATEST(COALESCE(p_limit, 12), 1), 30);
  v_my_uni text := '';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(trim(COALESCE(u.university, ''))) INTO v_my_uni
  FROM public.users u
  WHERE u.uid = v_uid;

  RETURN QUERY
  SELECT
    c.clip_id,
    c.creator_uid,
    c.creator_name,
    c.creator_gsa_id,
    c.creator_university,
    c.week_id,
    c.mission_number,
    c.platform,
    c.video_url,
    c.normalized_url,
    c.video_links,
    c.buzz_count,
    c.help_prompt,
    c.best_feedback_remaining,
    c.helpful_tip_remaining,
    c.spotlight_expires_at,
    c.created_at,
    CASE
      WHEN c.buzz_count >= 30 THEN 4
      WHEN c.buzz_count >= 15 THEN 3
      WHEN c.buzz_count >= 5 THEN 2
      ELSE 1
    END::integer AS wave_number,
    EXISTS (
      SELECT 1 FROM public.supports s
      WHERE s.clip_id = c.clip_id AND s.supporter_uid = v_uid
    ) AS is_supported_by_me,
    (c.creator_uid = v_uid) AS is_own_clip
  FROM public.clips c
  WHERE c.week_id = v_week_id
    AND (
      p_wave IS NULL
      OR (p_wave = 1 AND c.buzz_count < 5)
      OR (p_wave = 2 AND c.buzz_count >= 5 AND c.buzz_count < 15)
      OR (p_wave = 3 AND c.buzz_count >= 15 AND c.buzz_count < 30)
      OR (p_wave = 4 AND c.buzz_count >= 30)
    )
  ORDER BY
    CASE WHEN p_wave IN (3, 4) THEN -c.buzz_count ELSE c.buzz_count END ASC,
    (v_my_uni <> '' AND lower(trim(COALESCE(c.creator_university, ''))) = v_my_uni) ASC,
    c.created_at ASC
  LIMIT v_lim;
END;
$$;

-- 9. Get Active 15-Minute Spotlight Clip
CREATE OR REPLACE FUNCTION public.get_active_spotlight()
RETURNS TABLE (
  clip_id uuid,
  creator_uid uuid,
  creator_name text,
  creator_gsa_id text,
  creator_university text,
  week_id text,
  mission_number smallint,
  platform text,
  video_url text,
  normalized_url text,
  video_links jsonb,
  buzz_count integer,
  help_prompt text,
  best_feedback_remaining smallint,
  helpful_tip_remaining smallint,
  spotlight_expires_at timestamptz,
  created_at timestamptz,
  is_supported_by_me boolean,
  is_own_clip boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    c.clip_id,
    c.creator_uid,
    c.creator_name,
    c.creator_gsa_id,
    c.creator_university,
    c.week_id,
    c.mission_number,
    c.platform,
    c.video_url,
    c.normalized_url,
    c.video_links,
    c.buzz_count,
    c.help_prompt,
    c.best_feedback_remaining,
    c.helpful_tip_remaining,
    c.spotlight_expires_at,
    c.created_at,
    EXISTS (
      SELECT 1 FROM public.supports s
      WHERE s.clip_id = c.clip_id AND s.supporter_uid = v_uid
    ) AS is_supported_by_me,
    (c.creator_uid = v_uid) AS is_own_clip
  FROM public.clips c
  WHERE c.week_id = v_week_id
    AND c.spotlight_expires_at IS NOT NULL
    AND c.spotlight_expires_at > now()
  ORDER BY c.spotlight_expires_at DESC
  LIMIT 1;
END;
$$;

-- 10. Upgrade confirm_buzz: Enforce >= 25s watch time, Daily 6 Buzz Cap (Asia/Bangkok), & Source ('QUEUE' | 'DIRECTORY')
DROP FUNCTION IF EXISTS public.confirm_buzz(uuid, text);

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
  v_user public.users%ROWTYPE;
  v_clip public.clips%ROWTYPE;
  v_week_id text := public.current_bangkok_week_id();
  v_today date := public.current_bangkok_date();
  v_msg text := trim(COALESCE(p_kudos_message, ''));
  v_watch_sec integer := COALESCE(p_watch_duration_sec, 0);
  v_source text := upper(trim(COALESCE(p_source, 'QUEUE')));
  v_daily_count integer;
  v_new_buzz integer;
  v_weekly_supports integer;
  v_unlocked integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Check 1: Page Visibility watch time >= 25s
  IF v_watch_sec < 25 THEN
    RAISE EXCEPTION 'Watch time incomplete: please watch for at least 25 seconds.';
  END IF;

  IF v_source NOT IN ('QUEUE', 'DIRECTORY') THEN
    RAISE EXCEPTION 'Invalid support source.';
  END IF;

  IF char_length(v_msg) < 5 OR char_length(v_msg) > 280 THEN
    RAISE EXCEPTION 'Kudos message must be between 5 and 280 characters.';
  END IF;

  -- Lock sender row to enforce Daily Buzz Cap atomically
  SELECT * INTO v_user FROM public.users WHERE uid = v_uid FOR UPDATE;
  IF NOT FOUND OR v_user.gsa_id IS NULL OR v_user.nickname IS NULL THEN
    RAISE EXCEPTION 'Please complete your GSA onboarding profile first.';
  END IF;

  -- Check 2: Daily Buzz Cap (max 6 Buzz / day in Asia/Bangkok)
  SELECT count(*)::integer INTO v_daily_count
  FROM public.supports s
  WHERE s.supporter_uid = v_uid
    AND (s.created_at AT TIME ZONE 'Asia/Bangkok')::date = v_today;

  IF v_daily_count >= 6 THEN
    RAISE EXCEPTION 'Daily Buzz cap (6/day) reached. Come back tomorrow!';
  END IF;

  SELECT * INTO v_clip FROM public.clips WHERE clip_id = p_clip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clip not found.';
  END IF;

  IF v_clip.week_id <> v_week_id THEN
    RAISE EXCEPTION 'This clip belongs to a previous mission cycle.';
  END IF;

  IF v_clip.creator_uid = v_uid THEN
    RAISE EXCEPTION 'You cannot support your own clip.';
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
      watch_duration_sec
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
      v_watch_sec
    );
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You have already supported this clip.';
  END;

  UPDATE public.clips
  SET buzz_count = buzz_count + 1
  WHERE clip_id = p_clip_id
  RETURNING buzz_count INTO v_new_buzz;

  SELECT count(*)::integer INTO v_weekly_supports
  FROM public.supports
  WHERE supporter_uid = v_uid
    AND week_id = v_week_id
    AND is_flagged_fake = false;

  UPDATE public.users
  SET
    daily_buzz_count = v_daily_count + 1,
    last_buzz_date = v_today,
    weekly_buzz_earned = v_weekly_supports,
    weekly_buzz_week_id = v_week_id,
    total_supports_all_time = total_supports_all_time + 1,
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
    'daily_buzz_count', v_daily_count + 1,
    'daily_buzz_limit', 6
  );
END;
$$;

-- 11. Award Honey RPC (Enforces all 4 Anti-Collusion Guardrails + Soft Thank-You Conversion on 30% Intra-Uni Cap)
CREATE OR REPLACE FUNCTION public.award_honey(
  p_support_id uuid,
  p_tier text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_tier text := upper(trim(COALESCE(p_tier, '')));
  v_amount integer;
  v_support public.supports%ROWTYPE;
  v_clip public.clips%ROWTYPE;
  v_creator public.users%ROWTYPE;
  v_supporter public.users%ROWTYPE;
  v_already_rewarded boolean;
  v_same_uni boolean := false;
  v_same_uni_honey integer := 0;
  v_total_weekly_honey integer := 0;
  v_new_best smallint;
  v_new_helpful smallint;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_tier = 'BEST_FEEDBACK' THEN
    v_amount := 3;
  ELSIF v_tier = 'HELPFUL_TIP' THEN
    v_amount := 1;
  ELSE
    RAISE EXCEPTION 'Invalid reward tier. Use BEST_FEEDBACK or HELPFUL_TIP.';
  END IF;

  SELECT * INTO v_support FROM public.supports WHERE support_id = p_support_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Support log not found.';
  END IF;

  IF v_support.creator_uid <> v_uid THEN
    RAISE EXCEPTION 'Only the clip creator can award Honey for this comment.';
  END IF;

  IF v_support.is_flagged_fake THEN
    RAISE EXCEPTION 'Cannot award Honey to a comment flagged as missing/fake.';
  END IF;

  IF v_support.reward_type <> 'NONE' THEN
    RAISE EXCEPTION 'This comment has already been rewarded.';
  END IF;

  -- Guardrail 1: Queue-Only Eligibility
  IF v_support.source <> 'QUEUE' THEN
    RAISE EXCEPTION 'Only Buzz Queue interactions are eligible for Honey.';
  END IF;

  -- Lock clip to check per-clip Honey budget atomically
  SELECT * INTO v_clip FROM public.clips WHERE clip_id = v_support.clip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clip not found.';
  END IF;

  -- Guardrail 2: Fixed Budget per Clip (1 Best Feedback +3, 2 Helpful Tips +1)
  IF v_tier = 'BEST_FEEDBACK' AND v_clip.best_feedback_remaining <= 0 THEN
    RAISE EXCEPTION 'No Best Feedback (+3 Honey) quota remaining for this clip.';
  END IF;
  IF v_tier = 'HELPFUL_TIP' AND v_clip.helpful_tip_remaining <= 0 THEN
    RAISE EXCEPTION 'No Helpful Tip (+1 Honey) quota remaining for this clip.';
  END IF;

  -- Guardrail 3: 1-on-1 Weekly Lock (Creator A -> Supporter B max once per week)
  SELECT EXISTS (
    SELECT 1
    FROM public.supports s
    WHERE s.week_id = v_support.week_id
      AND s.creator_uid = v_uid
      AND s.supporter_uid = v_support.supporter_uid
      AND s.honey_awarded > 0
  ) INTO v_already_rewarded;

  IF v_already_rewarded THEN
    RAISE EXCEPTION 'You have already awarded Honey to this ambassador this week (1-on-1 weekly lock).';
  END IF;

  -- Lock supporter & creator profiles
  SELECT * INTO v_creator FROM public.users WHERE uid = v_uid;
  SELECT * INTO v_supporter FROM public.users WHERE uid = v_support.supporter_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supporter profile not found.';
  END IF;

  -- Guardrail 4: 30% Intra-University Cap (Soft-convert excess into THANK_YOU badge, +0 Honey, preserve creator quota)
  v_same_uni :=
    trim(COALESCE(v_creator.university, '')) <> ''
    AND trim(COALESCE(v_supporter.university, '')) <> ''
    AND lower(trim(v_creator.university)) = lower(trim(v_supporter.university));

  IF v_same_uni THEN
    SELECT COALESCE(sum(s.honey_awarded), 0)::integer INTO v_total_weekly_honey
    FROM public.supports s
    WHERE s.supporter_uid = v_supporter.uid
      AND s.week_id = v_support.week_id
      AND s.honey_awarded > 0;

    SELECT COALESCE(sum(s.honey_awarded), 0)::integer INTO v_same_uni_honey
    FROM public.supports s
    JOIN public.clips c ON c.clip_id = s.clip_id
    WHERE s.supporter_uid = v_supporter.uid
      AND s.week_id = v_support.week_id
      AND s.honey_awarded > 0
      AND lower(trim(COALESCE(c.creator_university, ''))) = lower(trim(v_supporter.university));

    IF v_total_weekly_honey >= 3
       AND (v_same_uni_honey::numeric / GREATEST(v_total_weekly_honey, 1)::numeric) >= 0.30 THEN
      -- Soft conversion: record THANK_YOU (+0 Honey), preserve creator's clip quota!
      UPDATE public.supports
      SET
        reward_type = 'THANK_YOU',
        honey_awarded = 0,
        rewarded_at = now()
      WHERE support_id = p_support_id;

      RETURN jsonb_build_object(
        'status', 'CONVERTED_THANK_YOU',
        'support_id', p_support_id,
        'clip_id', v_clip.clip_id,
        'reward_type', 'THANK_YOU',
        'honey_awarded', 0,
        'best_feedback_remaining', v_clip.best_feedback_remaining,
        'helpful_tip_remaining', v_clip.helpful_tip_remaining
      );
    END IF;
  END IF;

  -- Execute atomic reward grant
  v_new_best := v_clip.best_feedback_remaining - CASE WHEN v_tier = 'BEST_FEEDBACK' THEN 1 ELSE 0 END;
  v_new_helpful := v_clip.helpful_tip_remaining - CASE WHEN v_tier = 'HELPFUL_TIP' THEN 1 ELSE 0 END;

  UPDATE public.clips
  SET
    best_feedback_remaining = v_new_best,
    helpful_tip_remaining = v_new_helpful
  WHERE clip_id = v_clip.clip_id;

  UPDATE public.supports
  SET
    reward_type = v_tier,
    honey_awarded = v_amount,
    rewarded_at = now()
  WHERE support_id = p_support_id;

  UPDATE public.users
  SET
    weekly_honey_earned = CASE
      WHEN v_support.week_id = public.current_bangkok_week_id() THEN
        (CASE WHEN weekly_honey_week_id = v_support.week_id THEN weekly_honey_earned ELSE 0 END) + v_amount
      ELSE weekly_honey_earned
    END,
    weekly_honey_week_id = CASE
      WHEN v_support.week_id = public.current_bangkok_week_id() THEN v_support.week_id
      ELSE weekly_honey_week_id
    END,
    honey_spendable = honey_spendable + v_amount,
    updated_at = now()
  WHERE uid = v_supporter.uid;

  RETURN jsonb_build_object(
    'status', 'AWARDED',
    'support_id', p_support_id,
    'clip_id', v_clip.clip_id,
    'reward_type', v_tier,
    'honey_awarded', v_amount,
    'best_feedback_remaining', v_new_best,
    'helpful_tip_remaining', v_new_helpful
  );
END;
$$;

-- 12. Flag Missing / Fake Comment RPC
CREATE OR REPLACE FUNCTION public.flag_fake_support(
  p_support_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_support public.supports%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_support FROM public.supports WHERE support_id = p_support_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Support log not found.';
  END IF;

  IF v_support.creator_uid <> v_uid THEN
    RAISE EXCEPTION 'Only the clip creator can report this comment.';
  END IF;

  IF v_support.honey_awarded > 0 THEN
    RAISE EXCEPTION 'Cannot flag a comment that has already been awarded Honey.';
  END IF;

  IF v_support.is_flagged_fake THEN
    RAISE EXCEPTION 'This comment has already been reported.';
  END IF;

  UPDATE public.supports
  SET
    is_flagged_fake = true,
    flagged_at = now()
  WHERE support_id = p_support_id;

  RETURN jsonb_build_object(
    'support_id', p_support_id,
    'is_flagged_fake', true
  );
END;
$$;

-- 13. Burn 5 Spendable Honey for 15-Minute Spotlight (1 global slot at a time; preserves weekly_honey_earned!)
CREATE OR REPLACE FUNCTION public.activate_spotlight(
  p_clip_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
  v_user public.users%ROWTYPE;
  v_clip public.clips%ROWTYPE;
  v_active_expires timestamptz;
  v_new_expires timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Serialize global Spotlight queue activation to guarantee max 1 active Spotlight at a time
  PERFORM pg_advisory_xact_lock(88421001);

  SELECT c.spotlight_expires_at INTO v_active_expires
  FROM public.clips c
  WHERE c.week_id = v_week_id
    AND c.spotlight_expires_at IS NOT NULL
    AND c.spotlight_expires_at > now()
  ORDER BY c.spotlight_expires_at DESC
  LIMIT 1;

  IF v_active_expires IS NOT NULL THEN
    RAISE EXCEPTION 'A 15-minute Spotlight is already active right now. Please wait until it finishes.';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  IF v_user.honey_spendable < 5 THEN
    RAISE EXCEPTION 'You need at least 5 spendable Honey to activate a 15-minute Spotlight.';
  END IF;

  SELECT * INTO v_clip FROM public.clips WHERE clip_id = p_clip_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clip not found.';
  END IF;

  IF v_clip.creator_uid <> v_uid THEN
    RAISE EXCEPTION 'You can only activate Spotlight on your own clip.';
  END IF;

  IF v_clip.week_id <> v_week_id THEN
    RAISE EXCEPTION 'Spotlight is only available for clips from the current week.';
  END IF;

  v_new_expires := now() + interval '15 minutes';

  -- Deduct ONLY from honey_spendable; weekly_honey_earned remains intact!
  UPDATE public.users
  SET
    honey_spendable = honey_spendable - 5,
    updated_at = now()
  WHERE uid = v_uid;

  UPDATE public.clips
  SET spotlight_expires_at = v_new_expires
  WHERE clip_id = p_clip_id;

  RETURN jsonb_build_object(
    'clip_id', p_clip_id,
    'spotlight_expires_at', v_new_expires,
    'honey_spendable', v_user.honey_spendable - 5
  );
END;
$$;

-- 14. Weekly Boss Leaderboard (Ranked strictly by weekly_honey_earned BEFORE Spotlight burn!)
CREATE OR REPLACE FUNCTION public.get_weekly_boss_leaderboard(p_week_id text DEFAULT NULL)
RETURNS TABLE (
  rank integer,
  uid uuid,
  gsa_id text,
  nickname text,
  university text,
  social_handle text,
  social_links jsonb,
  avatar_url text,
  weekly_honey_earned integer,
  weekly_support_count integer,
  is_self boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week text := COALESCE(p_week_id, public.current_bangkok_week_id());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  WITH honey_totals AS (
    SELECT
      s.supporter_uid,
      COALESCE(sum(s.honey_awarded), 0)::integer AS honey_sum,
      count(*) FILTER (WHERE s.is_flagged_fake = false)::integer AS buzz_cnt,
      min(s.rewarded_at) FILTER (WHERE s.honey_awarded > 0) AS first_reward_at
    FROM public.supports s
    WHERE s.week_id = v_week
    GROUP BY s.supporter_uid
    HAVING COALESCE(sum(s.honey_awarded), 0) > 0
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY h.honey_sum DESC, h.first_reward_at ASC NULLS LAST
      )::integer AS rnk,
      u.uid,
      u.gsa_id,
      u.nickname,
      u.university,
      u.social_handle,
      u.social_links,
      u.avatar_url,
      h.honey_sum AS weekly_honey_earned,
      h.buzz_cnt AS weekly_support_count,
      (u.uid = v_uid) AS is_self
    FROM honey_totals h
    JOIN public.users u ON u.uid = h.supporter_uid
    WHERE u.gsa_id IS NOT NULL
  )
  SELECT
    r.rnk,
    r.uid,
    r.gsa_id,
    r.nickname,
    r.university,
    r.social_handle,
    r.social_links,
    r.avatar_url,
    r.weekly_honey_earned,
    r.weekly_support_count,
    r.is_self
  FROM ranked r
  WHERE r.rnk <= 10 OR r.is_self = true
  ORDER BY r.rnk ASC;
END;
$$;

-- 15. University Ranking (Sum of weekly_honey_earned by university before Spotlight burn)
CREATE OR REPLACE FUNCTION public.get_university_rankings(p_week_id text DEFAULT NULL)
RETURNS TABLE (
  rank integer,
  university text,
  total_honey integer,
  contributor_count integer,
  is_my_university boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week text := COALESCE(p_week_id, public.current_bangkok_week_id());
  v_my_uni text := '';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(trim(COALESCE(u.university, ''))) INTO v_my_uni
  FROM public.users u
  WHERE u.uid = v_uid;

  RETURN QUERY
  WITH uni_totals AS (
    SELECT
      u.university AS uni_name,
      COALESCE(sum(s.honey_awarded), 0)::integer AS honey_sum,
      count(DISTINCT s.supporter_uid)::integer AS contributors,
      min(s.rewarded_at) AS first_reward_at
    FROM public.supports s
    JOIN public.users u ON u.uid = s.supporter_uid
    WHERE s.week_id = v_week
      AND s.honey_awarded > 0
      AND trim(COALESCE(u.university, '')) <> ''
    GROUP BY u.university
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (ORDER BY ut.honey_sum DESC, ut.contributors DESC, ut.first_reward_at ASC)::integer AS rnk,
      ut.uni_name,
      ut.honey_sum,
      ut.contributors,
      (v_my_uni <> '' AND lower(trim(ut.uni_name)) = v_my_uni) AS is_mine
    FROM uni_totals ut
  )
  SELECT r.rnk, r.uni_name, r.honey_sum, r.contributors, r.is_mine
  FROM ranked r
  WHERE r.rnk <= 15 OR r.is_mine = true
  ORDER BY r.rnk ASC;
END;
$$;

-- 16. Directory Clips Lookup (Encouragement only — source='DIRECTORY', non-eligible for Honey)
CREATE OR REPLACE FUNCTION public.get_directory_clips(p_creator_uid uuid)
RETURNS TABLE (
  clip_id uuid,
  creator_uid uuid,
  creator_name text,
  creator_gsa_id text,
  creator_university text,
  week_id text,
  mission_number smallint,
  platform text,
  video_url text,
  normalized_url text,
  video_links jsonb,
  buzz_count integer,
  help_prompt text,
  best_feedback_remaining smallint,
  helpful_tip_remaining smallint,
  spotlight_expires_at timestamptz,
  created_at timestamptz,
  is_supported_by_me boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    c.clip_id,
    c.creator_uid,
    c.creator_name,
    c.creator_gsa_id,
    c.creator_university,
    c.week_id,
    c.mission_number,
    c.platform,
    c.video_url,
    c.normalized_url,
    c.video_links,
    c.buzz_count,
    c.help_prompt,
    c.best_feedback_remaining,
    c.helpful_tip_remaining,
    c.spotlight_expires_at,
    c.created_at,
    EXISTS (
      SELECT 1 FROM public.supports s
      WHERE s.clip_id = c.clip_id AND s.supporter_uid = v_uid
    ) AS is_supported_by_me
  FROM public.clips c
  WHERE c.creator_uid = p_creator_uid
    AND c.week_id = v_week_id
  ORDER BY c.mission_number ASC;
END;
$$;

-- 17. Function Execution Grants
REVOKE ALL ON FUNCTION public.current_bangkok_date() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_bangkok_date() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_my_wallet() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_wallet() TO authenticated;

REVOKE ALL ON FUNCTION public.submit_clip_multi(text[], smallint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clip_multi(text[], smallint, text) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_clip(text, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clip(text, smallint) TO authenticated;

REVOKE ALL ON FUNCTION public.get_buzz_queue(uuid[], integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_buzz_queue(uuid[], integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_wave_feed(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_wave_feed(integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_active_spotlight() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_spotlight() TO authenticated;

REVOKE ALL ON FUNCTION public.confirm_buzz(uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_buzz(uuid, text, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION public.award_honey(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_honey(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.flag_fake_support(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.flag_fake_support(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.activate_spotlight(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_spotlight(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_weekly_boss_leaderboard(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_weekly_boss_leaderboard(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_university_rankings(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_university_rankings(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_directory_clips(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_directory_clips(uuid) TO authenticated;
