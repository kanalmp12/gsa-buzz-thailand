-- Cross-device bonus points (check-in, quests, gacha, reactions...) so every device sees the same score.
CREATE TABLE IF NOT EXISTS public.user_bonus_points (
  uid uuid PRIMARY KEY,
  points integer NOT NULL DEFAULT 0 CHECK (points >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_bonus_points ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bonus points readable" ON public.user_bonus_points;
CREATE POLICY "bonus points readable" ON public.user_bonus_points FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.add_bonus_points(p_delta integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v integer;
BEGIN
  IF auth.uid() IS NULL OR p_delta IS NULL OR p_delta <= 0 OR p_delta > 5000 THEN RETURN NULL; END IF;
  INSERT INTO public.user_bonus_points(uid, points) VALUES (auth.uid(), p_delta)
  ON CONFLICT (uid) DO UPDATE SET points = public.user_bonus_points.points + p_delta, updated_at = now()
  RETURNING points INTO v;
  RETURN v;
END $$;
GRANT EXECUTE ON FUNCTION public.add_bonus_points(integer) TO authenticated;
