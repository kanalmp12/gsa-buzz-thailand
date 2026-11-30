-- GSA Buzz Migration 006:
-- 1. 11-Week Auto-Advancing Campaign Schedule (Week 7 -> Week 8 -> ... -> Week 11)
--    When a week finishes, its clips automatically shift into the Retro Backlog Waterfall (1.5x Buzz More Bonus)!
-- 2. Fair Backlog Vault 3-Ticket Rule for Every Account:
--    - Backlog Ticket #1: FREE immediately (0 Buzz) so every account can seed past clips right away
--    - Backlog Ticket #2: Unlocks at 2 weekly Buzz supports
--    - Backlog Ticket #3: Unlocks at 4 weekly Buzz supports
-- 3. Global Buzzer Hive Counter (Milestones: 500, 1000, 3000, 5000, 10000)
-- 4. System Feedback & Bug Bounty Table (`public.system_feedback`) with Admin Special Score Rewards

-- 1. Upgrade `campaign_config` to support 11-Week Campaign & automatic week progression
ALTER TABLE public.campaign_config
  ADD COLUMN IF NOT EXISTS total_campaign_weeks integer NOT NULL DEFAULT 11 CHECK (total_campaign_weeks >= 7 AND total_campaign_weeks <= 52),
  ADD COLUMN IF NOT EXISTS week_7_anchor_date date NOT NULL DEFAULT '2026-11-30';

UPDATE public.campaign_config
SET total_campaign_weeks = 11
WHERE id = 1;

-- Dynamic 11-week campaign calculator:
-- Automatically advances from Week 7 -> Week 8 -> Week 9 -> Week 10 -> Week 11 every Monday 00:00 (Asia/Bangkok)
-- or respects a higher manual override in `campaign_config.current_campaign_week`.
CREATE OR REPLACE FUNCTION public.current_campaign_week()
RETURNS integer
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_cfg public.campaign_config%ROWTYPE;
  v_today date := (now() AT TIME ZONE 'Asia/Bangkok')::date;
  v_weeks_elapsed integer := 0;
  v_computed integer := 7;
BEGIN
  SELECT * INTO v_cfg FROM public.campaign_config WHERE id = 1;
  IF NOT FOUND THEN
    RETURN 7;
  END IF;

  IF v_today >= v_cfg.week_7_anchor_date THEN
    v_weeks_elapsed := ((v_today - v_cfg.week_7_anchor_date) / 7);
  END IF;

  v_computed := LEAST(
    v_cfg.total_campaign_weeks,
    GREATEST(v_cfg.current_campaign_week, 7 + v_weeks_elapsed)
  );

  RETURN v_computed;
END;
$$;

-- Helper for admins or cron to advance to the next campaign week (e.g. Week 7 -> Week 8)
-- while locking the completed week's champions into `weekly_hall_of_fame`.
CREATE OR REPLACE FUNCTION public.advance_campaign_week(
  p_finalize_previous boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prev_week integer := public.current_campaign_week();
  v_next_week integer;
  v_total_weeks integer := 11;
BEGIN
  SELECT total_campaign_weeks INTO v_total_weeks
  FROM public.campaign_config
  WHERE id = 1;

  IF p_finalize_previous THEN
    BEGIN
      PERFORM public.finalize_weekly_champions(v_prev_week, false);
    EXCEPTION WHEN OTHERS THEN
      -- Continue even if no honey was awarded yet
      NULL;
    END;
  END IF;

  v_next_week := LEAST(COALESCE(v_total_weeks, 11), v_prev_week + 1);

  UPDATE public.campaign_config
  SET
    current_campaign_week = v_next_week,
    updated_at = now()
  WHERE id = 1;

  RETURN jsonb_build_object(
    'previous_week', v_prev_week,
    'current_campaign_week', v_next_week,
    'total_campaign_weeks', COALESCE(v_total_weeks, 11),
    'week_7_moved_to_retro_waterfall', (v_next_week > v_prev_week)
  );
END;
$$;

-- 2. Upgrade `get_my_wallet` & `submit_clip_multi` with Fair Backlog 3-Ticket Rule (0 / 2 / 4 Buzz)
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
  v_backlog_unlocked_count integer := 1;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid;
  IF NOT FOUND THEN
    RETURN QUERY SELECT
      v_week_id, v_today, v_campaign_week,
      0, 6, 0, 0, 0, 0, 0, 0, 0, 3, true;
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

  -- Fair Backlog 3-Ticket Rule: Ticket #1 Free (0 Buzz), Ticket #2 at 2 Buzz, Ticket #3 at 4 Buzz
  v_backlog_unlocked_count := 1
    + CASE WHEN v_weekly_buzz >= 2 THEN 1 ELSE 0 END
    + CASE WHEN v_weekly_buzz >= 4 THEN 1 ELSE 0 END;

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
    (v_backlog_submitted < v_backlog_unlocked_count);
END;
$$;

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
  v_backlog_unlocked integer;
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

  -- Quota Separation:
  -- Current Week (3-Ticket Rule: 0 / 3 / 6 Buzz)
  -- Backlog Vault (Fair 3-Ticket Rule: Ticket #1 Free at 0 Buzz, Ticket #2 at 2 Buzz, Ticket #3 at 4 Buzz)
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
    v_backlog_unlocked := 1
      + CASE WHEN v_support_count >= 2 THEN 1 ELSE 0 END
      + CASE WHEN v_support_count >= 4 THEN 1 ELSE 0 END;

    SELECT count(*)::integer INTO v_submitted_backlog
    FROM public.clips
    WHERE creator_uid = v_uid
      AND week_id = v_week_id
      AND mission_week < v_current_week;

    IF v_submitted_backlog >= 3 THEN
      RAISE EXCEPTION 'Backlog limit reached: you can submit up to 3 backlog clips per week.';
    END IF;

    IF v_submitted_backlog >= v_backlog_unlocked THEN
      RAISE EXCEPTION 'Next Backlog Ticket locked: complete % Buzz supports this week to unlock your next backlog ticket.',
        CASE WHEN v_submitted_backlog = 1 THEN 2 ELSE 4 END;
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
    RAISE EXCEPTION 'Please provide at least one video URL.';
  END IF;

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
    buzz_count,
    help_prompt,
    best_feedback_remaining,
    helpful_tip_remaining
  )
  VALUES (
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
    0,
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

  RETURN v_inserted;
END;
$$;

-- 3. Global Buzzer Hive Status RPC (Counts every verified Buzz across the 11-Week Campaign)
CREATE OR REPLACE FUNCTION public.get_buzzer_hive_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
DECLARE
  v_total_buzzes integer := 0;
  v_campaign_week integer := public.current_campaign_week();
  v_total_weeks integer := 11;
BEGIN
  SELECT count(*)::integer INTO v_total_buzzes
  FROM public.supports s
  WHERE COALESCE(s.is_flagged_fake, false) = false;

  SELECT COALESCE(c.total_campaign_weeks, 11) INTO v_total_weeks
  FROM public.campaign_config c
  WHERE c.id = 1;

  RETURN jsonb_build_object(
    'total_buzzes', v_total_buzzes,
    'current_campaign_week', v_campaign_week,
    'total_campaign_weeks', COALESCE(v_total_weeks, 11)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_buzzer_hive_status() TO anon, authenticated;

-- 4. System Feedback & Bug Bounty Table (`public.system_feedback`)
CREATE TABLE IF NOT EXISTS public.system_feedback (
  feedback_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uid uuid NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  gsa_id text,
  nickname text,
  university text,
  category text NOT NULL DEFAULT 'SUGGESTION' CHECK (category IN ('BUG', 'SUGGESTION', 'UX_IDEA')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 120),
  details text NOT NULL CHECK (char_length(trim(details)) BETWEEN 10 AND 1500),
  page_context text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'REVIEWED', 'REWARDED')),
  bonus_honey_awarded integer NOT NULL DEFAULT 0 CHECK (bonus_honey_awarded >= 0),
  bonus_buzz_more_awarded integer NOT NULL DEFAULT 0 CHECK (bonus_buzz_more_awarded >= 0),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_system_feedback_user
  ON public.system_feedback (user_uid, created_at DESC);

ALTER TABLE public.system_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.system_feedback FROM anon, authenticated;
GRANT SELECT, INSERT ON public.system_feedback TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'system_feedback' AND policyname = 'system_feedback_select_own'
  ) THEN
    CREATE POLICY system_feedback_select_own ON public.system_feedback
      FOR SELECT TO authenticated
      USING (auth.uid() = user_uid);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'system_feedback' AND policyname = 'system_feedback_insert_own'
  ) THEN
    CREATE POLICY system_feedback_insert_own ON public.system_feedback
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_uid);
  END IF;
END
$$;

-- Submit System Feedback / Bug Report RPC
CREATE OR REPLACE FUNCTION public.submit_system_feedback(
  p_category text,
  p_title text,
  p_details text,
  p_page_context text DEFAULT NULL
)
RETURNS public.system_feedback
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_user public.users%ROWTYPE;
  v_cat text := upper(trim(COALESCE(p_category, 'SUGGESTION')));
  v_title text := trim(COALESCE(p_title, ''));
  v_details text := trim(COALESCE(p_details, ''));
  v_inserted public.system_feedback%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_cat NOT IN ('BUG', 'SUGGESTION', 'UX_IDEA') THEN
    v_cat := 'SUGGESTION';
  END IF;

  IF char_length(v_title) < 3 OR char_length(v_title) > 120 THEN
    RAISE EXCEPTION 'Title must be between 3 and 120 characters.';
  END IF;

  IF char_length(v_details) < 10 OR char_length(v_details) > 1500 THEN
    RAISE EXCEPTION 'Description must be between 10 and 1500 characters.';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE uid = v_uid;

  INSERT INTO public.system_feedback (
    user_uid,
    gsa_id,
    nickname,
    university,
    category,
    title,
    details,
    page_context
  )
  VALUES (
    v_uid,
    v_user.gsa_id,
    v_user.nickname,
    v_user.university,
    v_cat,
    v_title,
    v_details,
    trim(COALESCE(p_page_context, ''))
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_system_feedback(text, text, text, text) TO authenticated;

-- Admin Special Score Award RPC for accepted Bug Reports & System Suggestions
CREATE OR REPLACE FUNCTION public.award_feedback_bounty(
  p_feedback_id uuid,
  p_bonus_honey integer DEFAULT 2,
  p_bonus_buzz_more integer DEFAULT 25,
  p_admin_note text DEFAULT 'ขอบคุณที่ช่วยแจ้งบัค/เสนอแนะพัฒนาระบบ GSA Buzz!'
)
RETURNS public.system_feedback
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_fb public.system_feedback%ROWTYPE;
  v_week_id text := public.current_bangkok_week_id();
BEGIN
  SELECT * INTO v_fb FROM public.system_feedback WHERE feedback_id = p_feedback_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Feedback entry not found';
  END IF;

  IF v_fb.status = 'REWARDED' THEN
    RAISE EXCEPTION 'This feedback report has already been rewarded.';
  END IF;

  UPDATE public.system_feedback
  SET
    status = 'REWARDED',
    bonus_honey_awarded = GREATEST(0, COALESCE(p_bonus_honey, 0)),
    bonus_buzz_more_awarded = GREATEST(0, COALESCE(p_bonus_buzz_more, 0)),
    admin_note = COALESCE(p_admin_note, admin_note)
  WHERE feedback_id = p_feedback_id
  RETURNING * INTO v_fb;

  UPDATE public.users
  SET
    weekly_honey_earned = CASE
      WHEN weekly_honey_week_id = v_week_id THEN weekly_honey_earned + v_fb.bonus_honey_awarded
      ELSE v_fb.bonus_honey_awarded
    END,
    weekly_honey_week_id = v_week_id,
    honey_spendable = honey_spendable + v_fb.bonus_honey_awarded,
    weekly_buzz_more = CASE
      WHEN weekly_buzz_more_week_id = v_week_id THEN weekly_buzz_more + v_fb.bonus_buzz_more_awarded
      ELSE v_fb.bonus_buzz_more_awarded
    END,
    weekly_buzz_more_week_id = v_week_id,
    season_buzz_more = season_buzz_more + v_fb.bonus_buzz_more_awarded,
    updated_at = now()
  WHERE uid = v_fb.user_uid;

  RETURN v_fb;
END;
$$;
