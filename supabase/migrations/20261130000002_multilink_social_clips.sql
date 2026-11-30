-- GSA Buzz Migration 002: Multi-platform social_links & multi-link mission clips

-- 1. Add social_links JSONB to public.users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Backfill any legacy social_handle into social_links
UPDATE public.users
SET social_links = jsonb_build_array(
  jsonb_build_object(
    'platform', 'tiktok',
    'handle', '@' || regexp_replace(trim(social_handle), '^@+', ''),
    'url', 'https://www.tiktok.com/@' || regexp_replace(trim(social_handle), '^@+', '')
  )
)
WHERE social_handle IS NOT NULL
  AND trim(social_handle) <> ''
  AND jsonb_array_length(social_links) = 0;

GRANT INSERT (social_links), UPDATE (social_links) ON public.users TO authenticated;

-- 2. Add video_links JSONB to public.clips and create clip_urls uniqueness table
ALTER TABLE public.clips
  ADD COLUMN IF NOT EXISTS video_links jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.clips
SET video_links = jsonb_build_array(
  jsonb_build_object(
    'platform', platform,
    'url', video_url,
    'normalized_url', normalized_url
  )
)
WHERE jsonb_array_length(video_links) = 0;

CREATE TABLE IF NOT EXISTS public.clip_urls (
  normalized_url text PRIMARY KEY,
  clip_id uuid NOT NULL REFERENCES public.clips(clip_id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('TIKTOK', 'REELS', 'SHORTS', 'OTHER')),
  video_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clip_urls_clip_id ON public.clip_urls (clip_id);

ALTER TABLE public.clip_urls ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.clip_urls FROM anon, authenticated;
GRANT SELECT ON public.clip_urls TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'clip_urls' AND policyname = 'clip_urls_select_authenticated'
  ) THEN
    CREATE POLICY clip_urls_select_authenticated ON public.clip_urls
      FOR SELECT TO authenticated
      USING (true);
  END IF;
END
$$;

INSERT INTO public.clip_urls (normalized_url, clip_id, platform, video_url)
SELECT normalized_url, clip_id, platform, video_url
FROM public.clips
ON CONFLICT (normalized_url) DO NOTHING;

-- 3. Multi-link mission clip submission RPC
CREATE OR REPLACE FUNCTION public.submit_clip_multi(
  p_video_urls text[],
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
      video_links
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
      v_links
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

-- Backwards-compatible wrapper for single-URL callers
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
  RETURN public.submit_clip_multi(ARRAY[p_video_url], p_mission_number);
END;
$$;

-- 4. Multi-social Leaderboard & Directory RPCs (v2 returning social_links jsonb without DROP)
CREATE OR REPLACE FUNCTION public.get_weekly_leaderboard_v2(p_week_id text DEFAULT NULL)
RETURNS TABLE (
  rank integer,
  uid uuid,
  gsa_id text,
  nickname text,
  university text,
  social_handle text,
  social_links jsonb,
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
      u.social_links,
      u.avatar_url,
      c.cnt AS weekly_support_count,
      (u.uid = v_uid) AS is_self
    FROM counts c
    JOIN public.users u ON u.uid = c.supporter_uid
    WHERE u.gsa_id IS NOT NULL
  )
  SELECT r.rnk, r.uid, r.gsa_id, r.nickname, r.university, r.social_handle, r.social_links, r.avatar_url, r.weekly_support_count, r.is_self
  FROM ranked r
  WHERE r.rnk <= 10 OR r.is_self = true
  ORDER BY r.rnk ASC;
END;
$$;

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
    u.social_links,
    u.avatar_url,
    u.total_supports_all_time
  FROM public.users u
  WHERE u.gsa_id IS NOT NULL
  ORDER BY COALESCE(u.university, '') ASC, COALESCE(u.nickname, '') ASC;
END;
$$;

-- 5. Function Execution Grants
REVOKE ALL ON FUNCTION public.submit_clip_multi(text[], smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clip_multi(text[], smallint) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_clip(text, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_clip(text, smallint) TO authenticated;

REVOKE ALL ON FUNCTION public.get_weekly_leaderboard_v2(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_weekly_leaderboard_v2(text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_ambassador_directory_v2() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_ambassador_directory_v2() TO authenticated;
