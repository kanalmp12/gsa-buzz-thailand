CREATE TABLE IF NOT EXISTS public.clip_reactions (
  clip_id uuid NOT NULL,
  uid uuid NOT NULL,
  reaction text NOT NULL CHECK (reaction IN ('happy','love','support','fire','honey')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clip_id, uid)
);
ALTER TABLE public.clip_reactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "reactions readable" ON public.clip_reactions;
CREATE POLICY "reactions readable" ON public.clip_reactions FOR SELECT USING (true);
DROP POLICY IF EXISTS "reactions own write" ON public.clip_reactions;
CREATE POLICY "reactions own write" ON public.clip_reactions FOR ALL TO authenticated
  USING (uid = auth.uid()) WITH CHECK (uid = auth.uid());
