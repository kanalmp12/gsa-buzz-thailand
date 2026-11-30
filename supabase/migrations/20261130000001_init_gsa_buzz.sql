-- GSA Buzz Initial Schema, RLS Policies, and Atomic RPCs
-- Timezone standard: Asia/Bangkok (UTC+7)

-- 1. Bangkok Week ID Helper (ISO week in Asia/Bangkok, e.g. '2026-W49')
CREATE OR REPLACE FUNCTION public.current_bangkok_week_id()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT to_char(now() AT TIME ZONE 'Asia/Bangkok', 'IYYY-"W"IW');
$$;

-- 2. Tables
CREATE TABLE IF NOT EXISTS public.users (
  uid uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  gsa_id text UNIQUE CHECK (gsa_id IS NULL OR gsa_id ~ '^GSATHB[0-9]{4}$'),
  nickname text CHECK (nickname IS NULL OR char_length(trim(nickname)) >= 1),
  university text,
  social_handle text,
  avatar_url text,
  total_supports_all_time integer NOT NULL DEFAULT 0 CHECK (total_supports_all_time >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_university ON public.users (university);
CREATE INDEX IF NOT EXISTS idx_users_total_supports ON public.users (total_supports_all_time DESC);

CREATE TABLE IF NOT EXISTS public.clips (
  clip_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_uid uuid NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  creator_name text NOT NULL,
  creator_gsa_id text NOT NULL,
  creator_university text NOT NULL,
  week_id text NOT NULL,
  mission_number smallint NOT NULL CHECK (mission_number IN (1, 2, 3)),
  platform text NOT NULL CHECK (platform IN ('TIKTOK', 'REELS', 'SHORTS', 'OTHER')),
  video_url text NOT NULL,
  normalized_url text NOT NULL UNIQUE,
  buzz_count integer NOT NULL DEFAULT 0 CHECK (buzz_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (creator_uid, week_id, mission_number)
);

CREATE INDEX IF NOT EXISTS idx_clips_queue ON public.clips (week_id, buzz_count ASC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_clips_creator_week ON public.clips (creator_uid, week_id);

CREATE TABLE IF NOT EXISTS public.supports (
  support_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clip_id uuid NOT NULL REFERENCES public.clips(clip_id) ON DELETE CASCADE,
  supporter_uid uuid NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  supporter_name text NOT NULL,
  supporter_gsa_id text NOT NULL,
  creator_uid uuid NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  week_id text NOT NULL,
  kudos_message text NOT NULL CHECK (char_length(trim(kudos_message)) >= 5 AND char_length(kudos_message) <= 280),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (supporter_uid <> creator_uid),
  UNIQUE (clip_id, supporter_uid)
);

CREATE INDEX IF NOT EXISTS idx_supports_supporter_week ON public.supports (supporter_uid, week_id);
CREATE INDEX IF NOT EXISTS idx_supports_creator_week ON public.supports (creator_uid, week_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_supports_week ON public.supports (week_id);

CREATE TABLE IF NOT EXISTS public.weekly_stats (
  week_id text PRIMARY KEY,
  total_buzzes integer NOT NULL DEFAULT 0 CHECK (total_buzzes >= 0),
  total_clips integer NOT NULL DEFAULT 0 CHECK (total_clips >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Keep denormalized creator info fresh on clips/supports when profile changes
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
    SET supporter_name = COALESCE(NEW.nickname, supporter_name)
    WHERE supporter_uid = NEW.uid;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_sync_profile_denormalized
AFTER UPDATE OF nickname, university ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.sync_profile_denormalized();

-- 4. Row Level Security & Column Privileges
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_stats ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.users FROM anon, authenticated;
GRANT SELECT,
      INSERT (uid, email, gsa_id, nickname, university, social_handle, avatar_url),
      UPDATE (gsa_id, nickname, university, social_handle, avatar_url, updated_at)
  ON public.users TO authenticated;

REVOKE ALL ON public.clips FROM anon, authenticated;
GRANT SELECT ON public.clips TO authenticated;

REVOKE ALL ON public.supports FROM anon, authenticated;
GRANT SELECT ON public.supports TO authenticated;

REVOKE ALL ON public.weekly_stats FROM anon, authenticated;
GRANT SELECT ON public.weekly_stats TO anon, authenticated;

-- Users: owner-only SELECT/INSERT/UPDATE (prevents exposing raw email to peers)
CREATE POLICY users_select_own ON public.users
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = uid);

CREATE POLICY users_insert_own ON public.users
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = uid);

CREATE POLICY users_update_own ON public.users
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = uid)
  WITH CHECK ((select auth.uid()) = uid);

-- Clips: authenticated community read-only; writes exclusively via submit_clip/confirm_buzz RPCs
CREATE POLICY clips_select_authenticated ON public.clips
  FOR SELECT TO authenticated
  USING (true);

-- Supports: visible only to the supporter or clip creator; writes exclusively via confirm_buzz RPC
CREATE POLICY supports_select_participants ON public.supports
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = supporter_uid OR (select auth.uid()) = creator_uid);

-- Weekly stats: public counter read-only
CREATE POLICY weekly_stats_select_public ON public.weekly_stats
  FOR SELECT TO anon, authenticated
  USING (true);

-- 5. Atomic RPCs

-- 5a. Landing stats (public, zero PII)
CREATE OR REPLACE FUNCTION public.get_landing_stats()
RETURNS TABLE (
  week_id text,
  total_buzzes integer,
  total_clips integer,
  ambassador_count integer
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  WITH wk AS (
    SELECT public.current_bangkok_week_id() AS id
  )
  SELECT
    wk.id AS week_id,
    COALESCE((SELECT ws.total_buzzes FROM public.weekly_stats ws WHERE ws.week_id = wk.id), 0) AS total_buzzes,
    COALESCE((SELECT ws.total_clips FROM public.weekly_stats ws WHERE ws.week_id = wk.id), 0) AS total_clips,
    (SELECT count(*)::integer FROM public.users u WHERE u.gsa_id IS NOT NULL) AS ambassador_count
  FROM wk;
$$;

-- 5b. Smart 3-Card Buzz Queue (SECURITY INVOKER — RLS on clips & supports applies directly)
CREATE OR REPLACE FUNCTION public.get_buzz_queue(
  p_exclude_ids uuid[] DEFAULT '{}',
  p_soft_cap integer DEFAULT 5,
  p_limit integer DEFAULT 3
)
RETURNS SETOF public.clips
LANGUAGE plpgsql
SECURITY INVOKER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_week_id text := public.current_bangkok_week_id();
  v_cap integer := GREATEST(COALESCE(p_soft_cap, 5), 1);
  v_lim integer := LEAST(GREATEST(COALESCE(p_limit, 3), 1), 10);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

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
  ORDER BY (c.buzz_count >= v_cap) ASC, c.buzz_count ASC, c.created_at ASC
  LIMIT v_lim;
END;
$$;

-- 5c. Submit Mission Clip (enforces 3-for-1 Ticket Economy & Duplicate URL check)
CREATE OR REPLACE FUNCTION public.submit_clip(
  p_video_url text,
  p_mission_number smallint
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
  v_url text := trim(COALESCE(p_video_url, ''));
  v_norm text;
  v_host text;
  v_path text;
  v_query text;
  v_platform text;
  v_support_count integer;
  v_unlocked integer;
  v_submitted_count integer;
  v_inserted public.clips%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_mission_number NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'Mission number must be 1, 2, or 3';
  END IF;

  IF v_url !~* '^https?://[^\s/$.?#].[^\s]*$' THEN
    RAISE EXCEPTION 'Please enter a valid video URL starting with https://';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid FOR UPDATE;
  IF NOT FOUND OR v_user.gsa_id IS NULL OR v_user.nickname IS NULL OR v_user.university IS NULL THEN
    RAISE EXCEPTION 'Please complete your GSA onboarding profile before submitting a mission link.';
  END IF;

  -- Parse & normalize URL for duplicate prevention
  v_host := lower(regexp_replace(regexp_replace(v_url, '^https?://(www\.|m\.)?', '', 'i'), '[/?#].*$', ''));
  v_path := regexp_replace(regexp_replace(v_url, '^https?://[^/?#]+', '', 'i'), '[?#].*$', '');
  v_path := regexp_replace(v_path, '/+$', '');
  IF v_url ~ '\?' THEN
    v_query := regexp_replace(regexp_replace(v_url, '^[^?]*\?', ''), '#.*$', '');
  ELSE
    v_query := '';
  END IF;

  -- Preserve ?v= for YouTube watch URLs, strip tracking query strings elsewhere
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

  SELECT count(*)::integer INTO v_support_count
  FROM public.supports
  WHERE supporter_uid = v_uid AND week_id = v_week_id;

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
      normalized_url
    ) VALUES (
      v_uid,
      v_user.nickname,
      v_user.gsa_id,
      v_user.university,
      v_week_id,
      p_mission_number,
      v_platform,
      v_url,
      v_norm
    )
    RETURNING * INTO v_inserted;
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

-- 5d. Confirm Buzz (enforces anti-self-support, no double-support, min 5 char kudos, atomic increments)
CREATE OR REPLACE FUNCTION public.confirm_buzz(
  p_clip_id uuid,
  p_kudos_message text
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
  v_msg text := trim(COALESCE(p_kudos_message, ''));
  v_new_buzz integer;
  v_weekly_supports integer;
  v_unlocked integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF char_length(v_msg) < 5 OR char_length(v_msg) > 280 THEN
    RAISE EXCEPTION 'Kudos message must be between 5 and 280 characters.';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid;
  IF NOT FOUND OR v_user.gsa_id IS NULL OR v_user.nickname IS NULL THEN
    RAISE EXCEPTION 'Please complete your GSA onboarding profile first.';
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
      creator_uid,
      week_id,
      kudos_message
    ) VALUES (
      p_clip_id,
      v_uid,
      v_user.nickname,
      v_user.gsa_id,
      v_clip.creator_uid,
      v_week_id,
      v_msg
    );
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You have already supported this clip.';
  END;

  UPDATE public.clips
  SET buzz_count = buzz_count + 1
  WHERE clip_id = p_clip_id
  RETURNING buzz_count INTO v_new_buzz;

  UPDATE public.users
  SET total_supports_all_time = total_supports_all_time + 1,
      updated_at = now()
  WHERE uid = v_uid;

  INSERT INTO public.weekly_stats (week_id, total_buzzes, total_clips, updated_at)
  VALUES (v_week_id, 1, 0, now())
  ON CONFLICT (week_id) DO UPDATE
  SET total_buzzes = public.weekly_stats.total_buzzes + 1,
      updated_at = now();

  SELECT count(*)::integer INTO v_weekly_supports
  FROM public.supports
  WHERE supporter_uid = v_uid AND week_id = v_week_id;

  v_unlocked := 1
    + CASE WHEN v_weekly_supports >= 3 THEN 1 ELSE 0 END
    + CASE WHEN v_weekly_supports >= 6 THEN 1 ELSE 0 END;

  RETURN jsonb_build_object(
    'clip_id', p_clip_id,
    'buzz_count', v_new_buzz,
    'weekly_support_count', v_weekly_supports,
    'unlocked_tickets', v_unlocked
  );
END;
$$;

-- 5e. Weekly Top Supporters Leaderboard (Top 10 + caller row if outside Top 10, zero emails)
CREATE OR REPLACE FUNCTION public.get_weekly_leaderboard(p_week_id text DEFAULT NULL)
RETURNS TABLE (
  rank integer,
  uid uuid,
  gsa_id text,
  nickname text,
  university text,
  social_handle text,
  avatar_url text,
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
  WITH counts AS (
    SELECT
      s.supporter_uid,
      count(*)::integer AS cnt,
      min(s.created_at) AS first_at
    FROM public.supports s
    WHERE s.week_id = v_week
    GROUP BY s.supporter_uid
  ),
  ranked AS (
    SELECT
      ROW_NUMBER() OVER (ORDER BY c.cnt DESC, c.first_at ASC)::integer AS rnk,
      u.uid,
      u.gsa_id,
      u.nickname,
      u.university,
      u.social_handle,
      u.avatar_url,
      c.cnt AS weekly_support_count,
      (u.uid = v_uid) AS is_self
    FROM counts c
    JOIN public.users u ON u.uid = c.supporter_uid
    WHERE u.gsa_id IS NOT NULL
  )
  SELECT r.rnk, r.uid, r.gsa_id, r.nickname, r.university, r.social_handle, r.avatar_url, r.weekly_support_count, r.is_self
  FROM ranked r
  WHERE r.rnk <= 10 OR r.is_self = true
  ORDER BY r.rnk ASC;
END;
$$;

-- 5f. Ambassador Directory (zero emails exposed)
CREATE OR REPLACE FUNCTION public.get_ambassador_directory()
RETURNS TABLE (
  uid uuid,
  gsa_id text,
  nickname text,
  university text,
  social_handle text,
  avatar_url text,
  total_supports_all_time integer
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    u.uid,
    u.gsa_id,
    u.nickname,
    u.university,
    u.social_handle,
    u.avatar_url,
    u.total_supports_all_time
  FROM public.users u
  WHERE u.gsa_id IS NOT NULL
  ORDER BY COALESCE(u.university, '') ASC, COALESCE(u.nickname, '') ASC;
END;
$$;

-- 6. Function Execution Grants
REVOKE ALL ON FUNCTION public.sync_profile_denormalized() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.current_bangkok_week_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_bangkok_week_id() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_landing_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_landing_stats() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_buzz_queue(uuid[], integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_buzz_queue(uuid[], integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_clip(text, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clip(text, smallint) TO authenticated;

REVOKE ALL ON FUNCTION public.confirm_buzz(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_buzz(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_weekly_leaderboard(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_weekly_leaderboard(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_ambassador_directory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_ambassador_directory() TO authenticated;
