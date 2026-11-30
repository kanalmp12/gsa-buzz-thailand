-- GSA Buzz Migration 005: Waterfall Queue (Backlog Weeks 1–6 + Current Week 7),
-- 1.5x Retro "Buzz More" University Bonus, and 3-Tier Leaderboard System
-- (Live Weekly Arena, Weekly Hall of Fame W1–W6+, Season Grand University Ranking)
-- Timezone standard: Asia/Bangkok (UTC+7)

-- 1. Campaign Week Configuration (defaults to Week 7; updateable without code redeploy)
CREATE TABLE IF NOT EXISTS public.campaign_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  current_campaign_week integer NOT NULL DEFAULT 7 CHECK (current_campaign_week >= 1 AND current_campaign_week <= 52),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.campaign_config (id, current_campaign_week)
VALUES (1, 7)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.campaign_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.campaign_config FROM anon, authenticated;
GRANT SELECT ON public.campaign_config TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'campaign_config' AND policyname = 'campaign_config_select_public'
  ) THEN
    CREATE POLICY campaign_config_select_public ON public.campaign_config
      FOR SELECT TO anon, authenticated
      USING (true);
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.current_campaign_week()
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT c.current_campaign_week FROM public.campaign_config c WHERE c.id = 1),
    7
  );
$$;

-- 2. Update `public.clips` (maps to `missions`) with mission_week, submitted_week, and generated is_retro
ALTER TABLE public.clips
  ADD COLUMN IF NOT EXISTS mission_week integer NOT NULL DEFAULT 7 CHECK (mission_week >= 1 AND mission_week <= 52),
  ADD COLUMN IF NOT EXISTS submitted_week integer NOT NULL DEFAULT 7 CHECK (submitted_week >= 1 AND submitted_week <= 52);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'clips'
      AND column_name = 'is_retro'
  ) THEN
    ALTER TABLE public.clips
      ADD COLUMN is_retro boolean GENERATED ALWAYS AS (mission_week < submitted_week) STORED;
  END IF;
END
$$;

-- Replace per-calendar-week mission uniqueness with per-(mission_week, mission_number) uniqueness
-- so ambassadors can submit Week 7 missions AND up to 3 Backlog Vault missions (W1-W6) in the same week.
ALTER TABLE public.clips
  DROP CONSTRAINT IF EXISTS clips_creator_uid_week_id_mission_number_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'clips_creator_mission_week_number_key'
      AND conrelid = 'public.clips'::regclass
  ) THEN
    ALTER TABLE public.clips
      ADD CONSTRAINT clips_creator_mission_week_number_key
      UNIQUE (creator_uid, mission_week, mission_number);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_clips_waterfall
  ON public.clips (mission_week DESC, buzz_count ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_clips_creator_week_retro
  ON public.clips (creator_uid, week_id, mission_week);

-- 3. Update `public.users` to track University "Buzz More" Contribution Points
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS weekly_buzz_more integer NOT NULL DEFAULT 0 CHECK (weekly_buzz_more >= 0),
  ADD COLUMN IF NOT EXISTS weekly_buzz_more_week_id text,
  ADD COLUMN IF NOT EXISTS season_buzz_more integer NOT NULL DEFAULT 0 CHECK (season_buzz_more >= 0);

CREATE INDEX IF NOT EXISTS idx_users_season_buzz_more
  ON public.users (university, season_buzz_more DESC);

-- 4. Update `public.supports` to audit Buzz More base + bonus points per support
ALTER TABLE public.supports
  ADD COLUMN IF NOT EXISTS buzz_more_base integer NOT NULL DEFAULT 0 CHECK (buzz_more_base >= 0),
  ADD COLUMN IF NOT EXISTS buzz_more_bonus integer NOT NULL DEFAULT 0 CHECK (buzz_more_bonus >= 0),
  ADD COLUMN IF NOT EXISTS is_retro_support boolean NOT NULL DEFAULT false;

-- Backfill existing supports with baseline +10 Buzz More & creator verification bonuses
UPDATE public.supports
SET
  buzz_more_base = CASE WHEN buzz_more_base = 0 THEN 10 ELSE buzz_more_base END,
  buzz_more_bonus = CASE
    WHEN buzz_more_bonus = 0 AND reward_type = 'BEST_FEEDBACK' THEN 20
    WHEN buzz_more_bonus = 0 AND reward_type = 'HELPFUL_TIP' THEN 10
    ELSE buzz_more_bonus
  END
WHERE is_flagged_fake = false;

WITH wk AS (
  SELECT public.current_bangkok_week_id() AS week_id
),
user_points AS (
  SELECT
    s.supporter_uid,
    COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus), 0)::integer AS total_season,
    COALESCE(
      sum(s.buzz_more_base + s.buzz_more_bonus) FILTER (WHERE s.week_id = wk.week_id),
      0
    )::integer AS total_weekly
  FROM public.supports s
  CROSS JOIN wk
  WHERE s.is_flagged_fake = false
  GROUP BY s.supporter_uid
)
UPDATE public.users u
SET
  season_buzz_more = GREATEST(u.season_buzz_more, up.total_season),
  weekly_buzz_more = GREATEST(u.weekly_buzz_more, up.total_weekly),
  weekly_buzz_more_week_id = (SELECT week_id FROM wk)
FROM user_points up
WHERE u.uid = up.supporter_uid;

-- 5. Create `public.weekly_hall_of_fame` to permanently lock past weekly winners (W1-W6+)
CREATE TABLE IF NOT EXISTS public.weekly_hall_of_fame (
  week_number integer PRIMARY KEY CHECK (week_number >= 1),
  boss_user_id uuid REFERENCES public.users(uid) ON DELETE SET NULL,
  boss_nickname text,
  boss_gsa_id text,
  boss_university text,
  boss_honey_earned integer NOT NULL CHECK (boss_honey_earned >= 0),
  top_university varchar(150) NOT NULL,
  top_university_buzz_more integer NOT NULL CHECK (top_university_buzz_more >= 0),
  finalized_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.weekly_hall_of_fame ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weekly_hall_of_fame FROM anon, authenticated;
GRANT SELECT ON public.weekly_hall_of_fame TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'weekly_hall_of_fame' AND policyname = 'weekly_hall_of_fame_select_public'
  ) THEN
    CREATE POLICY weekly_hall_of_fame_select_public ON public.weekly_hall_of_fame
      FOR SELECT TO anon, authenticated
      USING (true);
  END IF;
END
$$;

-- 6. Upgrade `get_my_wallet` to include Buzz More points & Backlog Vault quota
DROP FUNCTION IF EXISTS public.get_my_wallet();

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
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
  v_today date := public.current_bangkok_date();
  v_campaign_week integer := public.current_campaign_week();
  v_user public.users%ROWTYPE;
  v_daily integer := 0;
  v_weekly_buzz integer := 0;
  v_weekly_honey integer := 0;
  v_same_uni_honey integer := 0;
  v_weekly_buzz_more integer := 0;
  v_backlog_submitted integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid;
  IF NOT FOUND THEN
    RETURN QUERY SELECT
      v_week_id, v_today, v_campaign_week,
      0, 6, 0, 0, 0, 0, 0, 0, 0, 3, false;
    RETURN;
  END IF;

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

  RETURN QUERY SELECT
    v_week_id,
    v_today,
    v_campaign_week,
    v_daily,
    6,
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
    (v_weekly_buzz >= 1);
END;
$$;

-- 7. Upgrade `submit_clip_multi`: Current Week (3-Ticket) vs Backlog Vault (W1-W6, max 3/week, unlocked at >= 1 support)
DROP FUNCTION IF EXISTS public.submit_clip_multi(text[], smallint, text);

CREATE OR REPLACE FUNCTION public.submit_clip_multi(
  p_video_urls text[],
  p_mission_number smallint,
  p_help_prompt text DEFAULT '',
  p_mission_week integer DEFAULT NULL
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
  v_current_week integer := public.current_campaign_week();
  v_mission_week integer := COALESCE(p_mission_week, public.current_campaign_week());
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
  v_submitted_current integer;
  v_submitted_backlog integer;
  v_inserted public.clips%ROWTYPE;
  v_item jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_mission_number NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'Mission number must be 1, 2, or 3';
  END IF;

  IF v_mission_week < 1 OR v_mission_week > v_current_week THEN
    RAISE EXCEPTION 'Mission week must be between 1 and %', v_current_week;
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

  -- Quota Separation: Current Week (3-Ticket Rule) vs Backlog Vault (W1-W6)
  IF v_mission_week = v_current_week THEN
    v_unlocked := 1
      + CASE WHEN v_support_count >= 3 THEN 1 ELSE 0 END
      + CASE WHEN v_support_count >= 6 THEN 1 ELSE 0 END;

    SELECT count(*)::integer INTO v_submitted_current
    FROM public.clips
    WHERE creator_uid = v_uid
      AND week_id = v_week_id
      AND mission_week = v_current_week;

    IF v_submitted_current >= v_unlocked THEN
      RAISE EXCEPTION 'Ticket locked: support more peers this week to unlock your next mission slot.';
    END IF;
  ELSE
    -- Backlog Vault (mission_week < current_campaign_week)
    IF v_support_count < 1 THEN
      RAISE EXCEPTION 'Backlog Vault locked: complete at least 1 Buzz support this week to unlock backlog submissions.';
    END IF;

    SELECT count(*)::integer INTO v_submitted_backlog
    FROM public.clips
    WHERE creator_uid = v_uid
      AND week_id = v_week_id
      AND mission_week < v_current_week;

    IF v_submitted_backlog >= 3 THEN
      RAISE EXCEPTION 'Backlog limit reached: you can submit up to 3 backlog clips per week.';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.clips
    WHERE creator_uid = v_uid
      AND mission_week = v_mission_week
      AND mission_number = p_mission_number
  ) THEN
    RAISE EXCEPTION 'Week % Mission #% has already been submitted.', v_mission_week, p_mission_number;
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
      mission_week,
      submitted_week,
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
      v_mission_week,
      v_current_week,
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
  RETURN public.submit_clip_multi(ARRAY[p_video_url], p_mission_number, '', NULL);
END;
$$;

-- 8. Waterfall Queue Algorithm (Current Week 7 -> Week 6 -> ... -> Week 1)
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
  v_current_week integer := public.current_campaign_week();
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
  WHERE c.creator_uid <> v_uid
    AND c.mission_week <= v_current_week
    AND NOT (c.clip_id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
    AND NOT EXISTS (
      SELECT 1
      FROM public.supports s
      WHERE s.clip_id = c.clip_id
        AND s.supporter_uid = v_uid
    )
  ORDER BY
    -- Step 1: Current Week (distance = 0) first, then cascade Week 6 (1), Week 5 (2), ..., Week 1 (6)
    CASE
      WHEN c.mission_week = v_current_week THEN 0
      ELSE (v_current_week - c.mission_week)
    END ASC,
    -- Step 2: Within each week, prioritize Wave 1 (0-4 buzzes) / lowest buzz_count first
    c.buzz_count ASC,
    -- Step 3: Cross-university preference & FIFO
    CASE
      WHEN v_my_uni <> '' AND lower(trim(COALESCE(c.creator_university, ''))) <> v_my_uni THEN 0
      ELSE 1
    END ASC,
    c.created_at ASC
  LIMIT v_lim;
END;
$$;

-- Explicit Waterfall RPC returning `is_retro_bonus` boolean for API & UI consumers
CREATE OR REPLACE FUNCTION public.get_waterfall_queue(
  p_exclude_ids uuid[] DEFAULT '{}',
  p_limit integer DEFAULT 3
)
RETURNS TABLE (
  clip_id uuid,
  creator_uid uuid,
  creator_name text,
  creator_gsa_id text,
  creator_university text,
  week_id text,
  mission_week integer,
  submitted_week integer,
  is_retro boolean,
  is_retro_bonus boolean,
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
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_current_week integer := public.current_campaign_week();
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
  SELECT
    c.clip_id,
    c.creator_uid,
    c.creator_name,
    c.creator_gsa_id,
    c.creator_university,
    c.week_id,
    c.mission_week,
    c.submitted_week,
    c.is_retro,
    (c.mission_week < v_current_week) AS is_retro_bonus,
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
    c.created_at
  FROM public.clips c
  WHERE c.creator_uid <> v_uid
    AND c.mission_week <= v_current_week
    AND NOT (c.clip_id = ANY(COALESCE(p_exclude_ids, '{}'::uuid[])))
    AND NOT EXISTS (
      SELECT 1
      FROM public.supports s
      WHERE s.clip_id = c.clip_id
        AND s.supporter_uid = v_uid
    )
  ORDER BY
    CASE
      WHEN c.mission_week = v_current_week THEN 0
      ELSE (v_current_week - c.mission_week)
    END ASC,
    c.buzz_count ASC,
    CASE
      WHEN v_my_uni <> '' AND lower(trim(COALESCE(c.creator_university, ''))) <> v_my_uni THEN 0
      ELSE 1
    END ASC,
    c.created_at ASC
  LIMIT v_lim;
END;
$$;

-- Update `get_wave_feed` to also expose mission_week, submitted_week, is_retro, is_retro_bonus
DROP FUNCTION IF EXISTS public.get_wave_feed(integer, integer);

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
  mission_week integer,
  submitted_week integer,
  is_retro boolean,
  is_retro_bonus boolean,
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
  v_current_week integer := public.current_campaign_week();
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
    c.mission_week,
    c.submitted_week,
    c.is_retro,
    (c.mission_week < v_current_week) AS is_retro_bonus,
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
  WHERE c.mission_week <= v_current_week
    AND (
      p_wave IS NULL
      OR (p_wave = 1 AND c.buzz_count < 5)
      OR (p_wave = 2 AND c.buzz_count >= 5 AND c.buzz_count < 15)
      OR (p_wave = 3 AND c.buzz_count >= 15 AND c.buzz_count < 30)
      OR (p_wave = 4 AND c.buzz_count >= 30)
    )
  ORDER BY
    CASE
      WHEN c.mission_week = v_current_week THEN 0
      ELSE (v_current_week - c.mission_week)
    END ASC,
    CASE WHEN p_wave IN (3, 4) THEN -c.buzz_count ELSE c.buzz_count END ASC,
    (v_my_uni <> '' AND lower(trim(COALESCE(c.creator_university, ''))) = v_my_uni) ASC,
    c.created_at ASC
  LIMIT v_lim;
END;
$$;

-- 9. Upgrade `confirm_buzz`: +10 Buzz More (Standard) / +15 Buzz More (1.5x Retro Bonus)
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
  v_current_week integer := public.current_campaign_week();
  v_msg text := trim(COALESCE(p_kudos_message, ''));
  v_watch_sec integer := COALESCE(p_watch_duration_sec, 0);
  v_source text := upper(trim(COALESCE(p_source, 'QUEUE')));
  v_daily_count integer;
  v_new_buzz integer;
  v_weekly_supports integer;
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

  SELECT count(*)::integer INTO v_weekly_supports
  FROM public.supports
  WHERE supporter_uid = v_uid
    AND week_id = v_week_id
    AND is_flagged_fake = false;

  v_new_weekly_buzz_more := (
    CASE WHEN v_user.weekly_buzz_more_week_id = v_week_id THEN v_user.weekly_buzz_more ELSE 0 END
  ) + v_buzz_more_awarded;
  v_new_season_buzz_more := v_user.season_buzz_more + v_buzz_more_awarded;

  UPDATE public.users
  SET
    daily_buzz_count = v_daily_count + 1,
    last_buzz_date = v_today,
    weekly_buzz_earned = v_weekly_supports,
    weekly_buzz_week_id = v_week_id,
    weekly_buzz_more = v_new_weekly_buzz_more,
    weekly_buzz_more_week_id = v_week_id,
    season_buzz_more = v_new_season_buzz_more,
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
    'daily_buzz_limit', 6,
    'buzz_more_awarded', v_buzz_more_awarded,
    'is_retro_bonus', v_is_retro,
    'weekly_buzz_more', v_new_weekly_buzz_more,
    'season_buzz_more', v_new_season_buzz_more
  );
END;
$$;

-- 10. Upgrade `award_honey`: Keep all 4 anti-collusion guardrails + add +20 / +10 Buzz More University Bonus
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
  v_buzz_more_bonus integer;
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
  v_current_bkk_week text := public.current_bangkok_week_id();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_tier = 'BEST_FEEDBACK' THEN
    v_amount := 3;
    v_buzz_more_bonus := 20;
  ELSIF v_tier = 'HELPFUL_TIP' THEN
    v_amount := 1;
    v_buzz_more_bonus := 10;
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

  -- Guardrail 3: 1-on-1 Weekly Lock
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

  SELECT * INTO v_creator FROM public.users WHERE uid = v_uid;
  SELECT * INTO v_supporter FROM public.users WHERE uid = v_support.supporter_uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supporter profile not found.';
  END IF;

  -- Guardrail 4: 30% Intra-University Cap (Soft-convert to THANK_YOU, +0 Honey, +0 Buzz More bonus, preserve clip quota)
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
      UPDATE public.supports
      SET
        reward_type = 'THANK_YOU',
        honey_awarded = 0,
        buzz_more_bonus = 0,
        rewarded_at = now()
      WHERE support_id = p_support_id;

      RETURN jsonb_build_object(
        'status', 'CONVERTED_THANK_YOU',
        'support_id', p_support_id,
        'clip_id', v_clip.clip_id,
        'reward_type', 'THANK_YOU',
        'honey_awarded', 0,
        'buzz_more_bonus', 0,
        'best_feedback_remaining', v_clip.best_feedback_remaining,
        'helpful_tip_remaining', v_clip.helpful_tip_remaining
      );
    END IF;
  END IF;

  -- Execute atomic reward grant (+Honey AND +20/+10 Buzz More University Bonus)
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
    buzz_more_bonus = v_buzz_more_bonus,
    rewarded_at = now()
  WHERE support_id = p_support_id;

  UPDATE public.users
  SET
    weekly_honey_earned = CASE
      WHEN v_support.week_id = v_current_bkk_week THEN
        (CASE WHEN weekly_honey_week_id = v_support.week_id THEN weekly_honey_earned ELSE 0 END) + v_amount
      ELSE weekly_honey_earned
    END,
    weekly_honey_week_id = CASE
      WHEN v_support.week_id = v_current_bkk_week THEN v_support.week_id
      ELSE weekly_honey_week_id
    END,
    honey_spendable = honey_spendable + v_amount,
    weekly_buzz_more = CASE
      WHEN v_support.week_id = v_current_bkk_week THEN
        (CASE WHEN weekly_buzz_more_week_id = v_support.week_id THEN weekly_buzz_more ELSE 0 END) + v_buzz_more_bonus
      ELSE weekly_buzz_more
    END,
    weekly_buzz_more_week_id = CASE
      WHEN v_support.week_id = v_current_bkk_week THEN v_support.week_id
      ELSE weekly_buzz_more_week_id
    END,
    season_buzz_more = season_buzz_more + v_buzz_more_bonus,
    updated_at = now()
  WHERE uid = v_supporter.uid;

  RETURN jsonb_build_object(
    'status', 'AWARDED',
    'support_id', p_support_id,
    'clip_id', v_clip.clip_id,
    'reward_type', v_tier,
    'honey_awarded', v_amount,
    'buzz_more_bonus', v_buzz_more_bonus,
    'best_feedback_remaining', v_new_best,
    'helpful_tip_remaining', v_new_helpful
  );
END;
$$;

-- 11. 3-Tier Leaderboard RPCs

-- Tier 1A: Live Weekly Bosses (ranked by weekly_honey_earned DESC, weekly_buzz_more DESC)
DROP FUNCTION IF EXISTS public.get_weekly_boss_leaderboard(text);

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
  weekly_buzz_more integer,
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
  WITH stats AS (
    SELECT
      s.supporter_uid,
      COALESCE(sum(s.honey_awarded), 0)::integer AS honey_sum,
      COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus) FILTER (WHERE s.is_flagged_fake = false), 0)::integer AS buzz_more_sum,
      count(*) FILTER (WHERE s.is_flagged_fake = false)::integer AS buzz_cnt,
      min(s.created_at) AS first_at
    FROM public.supports s
    WHERE s.week_id = v_week
    GROUP BY s.supporter_uid
    HAVING COALESCE(sum(s.honey_awarded), 0) > 0
        OR COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus) FILTER (WHERE s.is_flagged_fake = false), 0) > 0
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY st.honey_sum DESC, st.buzz_more_sum DESC, st.first_at ASC
      )::integer AS rnk,
      u.uid,
      u.gsa_id,
      u.nickname,
      u.university,
      u.social_handle,
      u.social_links,
      u.avatar_url,
      st.honey_sum AS weekly_honey_earned,
      st.buzz_more_sum AS weekly_buzz_more,
      st.buzz_cnt AS weekly_support_count,
      (u.uid = v_uid) AS is_self
    FROM stats st
    JOIN public.users u ON u.uid = st.supporter_uid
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
    r.weekly_buzz_more,
    r.weekly_support_count,
    r.is_self
  FROM ranked r
  WHERE r.rnk <= 10 OR r.is_self = true
  ORDER BY r.rnk ASC;
END;
$$;

-- Tier 1B: Live Weekly University Arena (ranked by SUM(weekly_buzz_more) DESC)
DROP FUNCTION IF EXISTS public.get_university_rankings(text);

CREATE OR REPLACE FUNCTION public.get_university_rankings(p_week_id text DEFAULT NULL)
RETURNS TABLE (
  rank integer,
  university text,
  weekly_buzz_more integer,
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
      COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus) FILTER (WHERE s.is_flagged_fake = false), 0)::integer AS buzz_more_sum,
      COALESCE(sum(s.honey_awarded), 0)::integer AS honey_sum,
      count(DISTINCT s.supporter_uid) FILTER (WHERE s.is_flagged_fake = false)::integer AS contributors,
      min(s.created_at) AS first_at
    FROM public.supports s
    JOIN public.users u ON u.uid = s.supporter_uid
    WHERE s.week_id = v_week
      AND trim(COALESCE(u.university, '')) <> ''
    GROUP BY u.university
    HAVING COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus) FILTER (WHERE s.is_flagged_fake = false), 0) > 0
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY ut.buzz_more_sum DESC, ut.honey_sum DESC, ut.contributors DESC, ut.first_at ASC
      )::integer AS rnk,
      ut.uni_name,
      ut.buzz_more_sum,
      ut.honey_sum,
      ut.contributors,
      (v_my_uni <> '' AND lower(trim(ut.uni_name)) = v_my_uni) AS is_mine
    FROM uni_totals ut
  )
  SELECT r.rnk, r.uni_name, r.buzz_more_sum, r.honey_sum, r.contributors, r.is_mine
  FROM ranked r
  WHERE r.rnk <= 20 OR r.is_mine = true
  ORDER BY r.rnk ASC;
END;
$$;

-- Tier 2: Weekly Hall of Fame (W1-W6+ locked past champions)
CREATE OR REPLACE FUNCTION public.get_weekly_hall_of_fame()
RETURNS TABLE (
  week_number integer,
  boss_user_id uuid,
  boss_nickname text,
  boss_gsa_id text,
  boss_university text,
  boss_avatar_url text,
  boss_honey_earned integer,
  top_university text,
  top_university_buzz_more integer,
  finalized_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT
    h.week_number,
    h.boss_user_id,
    COALESCE(u.nickname, h.boss_nickname, 'Ambassador') AS boss_nickname,
    COALESCE(u.gsa_id, h.boss_gsa_id, '') AS boss_gsa_id,
    COALESCE(u.university, h.boss_university, '') AS boss_university,
    u.avatar_url AS boss_avatar_url,
    h.boss_honey_earned,
    h.top_university::text,
    h.top_university_buzz_more,
    h.finalized_at
  FROM public.weekly_hall_of_fame h
  LEFT JOIN public.users u ON u.uid = h.boss_user_id
  ORDER BY h.week_number ASC;
$$;

-- Tier 3: Season Grand Ranking (Cumulative University War W1 to Present)
CREATE OR REPLACE FUNCTION public.get_season_grand_ranking()
RETURNS TABLE (
  rank integer,
  university text,
  total_points integer,
  member_count integer,
  avg_points_per_member numeric,
  is_my_university boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_my_uni text := '';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT lower(trim(COALESCE(u.university, ''))) INTO v_my_uni
  FROM public.users u
  WHERE u.uid = v_uid;

  RETURN QUERY
  WITH agg AS (
    SELECT
      u.university AS uni_name,
      COALESCE(sum(u.season_buzz_more), 0)::integer AS total_pts,
      count(DISTINCT u.uid)::integer AS members
    FROM public.users u
    WHERE u.gsa_id IS NOT NULL
      AND trim(COALESCE(u.university, '')) <> ''
    GROUP BY u.university
    HAVING COALESCE(sum(u.season_buzz_more), 0) > 0
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY a.total_pts DESC, (a.total_pts::numeric / GREATEST(a.members, 1)) DESC, a.uni_name ASC
      )::integer AS rnk,
      a.uni_name,
      a.total_pts,
      a.members,
      round(a.total_pts::numeric / GREATEST(a.members, 1), 1) AS avg_pts,
      (v_my_uni <> '' AND lower(trim(a.uni_name)) = v_my_uni) AS is_mine
    FROM agg a
  )
  SELECT r.rnk, r.uni_name, r.total_pts, r.members, r.avg_pts, r.is_mine
  FROM ranked r
  ORDER BY r.rnk ASC;
END;
$$;

-- 12. Admin / Cron Helpers: Finalize Weekly Champions & Backfill Hall of Fame (service_role only)
CREATE OR REPLACE FUNCTION public.finalize_weekly_champions(
  p_week_number integer,
  p_reset_weekly boolean DEFAULT true
)
RETURNS public.weekly_hall_of_fame
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_week_id text := public.current_bangkok_week_id();
  v_boss_uid uuid;
  v_boss_nick text;
  v_boss_gsa text;
  v_boss_uni text;
  v_boss_honey integer := 0;
  v_top_uni text := 'N/A';
  v_top_uni_pts integer := 0;
  v_saved public.weekly_hall_of_fame%ROWTYPE;
BEGIN
  IF p_week_number IS NULL OR p_week_number < 1 THEN
    RAISE EXCEPTION 'Week number must be >= 1';
  END IF;

  -- Snapshot #1 Boss by weekly_honey_earned DESC, weekly_buzz_more DESC
  SELECT
    u.uid,
    u.nickname,
    u.gsa_id,
    u.university,
    COALESCE(sum(s.honey_awarded), 0)::integer
  INTO v_boss_uid, v_boss_nick, v_boss_gsa, v_boss_uni, v_boss_honey
  FROM public.supports s
  JOIN public.users u ON u.uid = s.supporter_uid
  WHERE s.week_id = v_week_id
    AND s.is_flagged_fake = false
  GROUP BY u.uid, u.nickname, u.gsa_id, u.university
  ORDER BY
    COALESCE(sum(s.honey_awarded), 0) DESC,
    COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus), 0) DESC,
    min(s.created_at) ASC
  LIMIT 1;

  -- Snapshot #1 University by SUM(weekly_buzz_more) DESC
  SELECT
    u.university,
    COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus), 0)::integer
  INTO v_top_uni, v_top_uni_pts
  FROM public.supports s
  JOIN public.users u ON u.uid = s.supporter_uid
  WHERE s.week_id = v_week_id
    AND s.is_flagged_fake = false
    AND trim(COALESCE(u.university, '')) <> ''
  GROUP BY u.university
  ORDER BY
    COALESCE(sum(s.buzz_more_base + s.buzz_more_bonus), 0) DESC,
    COALESCE(sum(s.honey_awarded), 0) DESC
  LIMIT 1;

  INSERT INTO public.weekly_hall_of_fame (
    week_number,
    boss_user_id,
    boss_nickname,
    boss_gsa_id,
    boss_university,
    boss_honey_earned,
    top_university,
    top_university_buzz_more,
    finalized_at
  ) VALUES (
    p_week_number,
    v_boss_uid,
    COALESCE(v_boss_nick, 'TBD'),
    v_boss_gsa,
    v_boss_uni,
    COALESCE(v_boss_honey, 0),
    COALESCE(v_top_uni, 'TBD'),
    COALESCE(v_top_uni_pts, 0),
    now()
  )
  ON CONFLICT (week_number) DO UPDATE
  SET
    boss_user_id = EXCLUDED.boss_user_id,
    boss_nickname = EXCLUDED.boss_nickname,
    boss_gsa_id = EXCLUDED.boss_gsa_id,
    boss_university = EXCLUDED.boss_university,
    boss_honey_earned = EXCLUDED.boss_honey_earned,
    top_university = EXCLUDED.top_university,
    top_university_buzz_more = EXCLUDED.top_university_buzz_more,
    finalized_at = now()
  RETURNING * INTO v_saved;

  IF p_reset_weekly THEN
    UPDATE public.users
    SET
      weekly_buzz_earned = 0,
      weekly_honey_earned = 0,
      weekly_buzz_more = 0,
      updated_at = now();
  END IF;

  RETURN v_saved;
END;
$$;

-- 13. Function Execution Grants
REVOKE ALL ON FUNCTION public.current_campaign_week() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_campaign_week() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_my_wallet() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_wallet() TO authenticated;

REVOKE ALL ON FUNCTION public.submit_clip_multi(text[], smallint, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clip_multi(text[], smallint, text, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_clip(text, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clip(text, smallint) TO authenticated;

REVOKE ALL ON FUNCTION public.get_buzz_queue(uuid[], integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_buzz_queue(uuid[], integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_waterfall_queue(uuid[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_waterfall_queue(uuid[], integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_wave_feed(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_wave_feed(integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.confirm_buzz(uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_buzz(uuid, text, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION public.award_honey(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_honey(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_weekly_boss_leaderboard(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_weekly_boss_leaderboard(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_university_rankings(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_university_rankings(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_weekly_hall_of_fame() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_weekly_hall_of_fame() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_season_grand_ranking() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_season_grand_ranking() TO authenticated;

-- Admin/Cron finalization RPC: restricted to service_role only (never callable directly by anon/authenticated)
REVOKE ALL ON FUNCTION public.finalize_weekly_champions(integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_weekly_champions(integer, boolean) TO service_role;
