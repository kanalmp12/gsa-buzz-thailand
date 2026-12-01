-- GSA Buzz Migration 20261201000004: Owner Leaderboard Overrides
-- Enables the project owner/admin to update University & Individual Ambassador scores
-- (SET exact score or +/- DELTA) across Live Weekly Arena and Season Grand Ranking,
-- keeping the scoreboard current at all times without mutating raw clips/supports logs.

CREATE TABLE IF NOT EXISTS public.leaderboard_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type text NOT NULL CHECK (target_type IN ('UNIVERSITY', 'USER')),
  target_key text NOT NULL,
  display_label text NOT NULL DEFAULT '',
  scope text NOT NULL DEFAULT 'BOTH' CHECK (scope IN ('WEEKLY', 'SEASON', 'BOTH')),
  mode text NOT NULL DEFAULT 'SET' CHECK (mode IN ('SET', 'DELTA')),
  points_value integer NOT NULL DEFAULT 0,
  honey_value integer,
  note text NOT NULL DEFAULT '',
  updated_by text NOT NULL DEFAULT 'OWNER',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leaderboard_overrides_target_scope_unique UNIQUE (target_type, target_key, scope)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_overrides_updated_at
  ON public.leaderboard_overrides (updated_at DESC);

ALTER TABLE public.leaderboard_overrides ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.leaderboard_overrides FROM anon, authenticated;
GRANT SELECT ON public.leaderboard_overrides TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'leaderboard_overrides'
      AND policyname = 'leaderboard_overrides_select_public'
  ) THEN
    CREATE POLICY leaderboard_overrides_select_public
      ON public.leaderboard_overrides
      FOR SELECT TO anon, authenticated
      USING (true);
  END IF;
END
$$;
