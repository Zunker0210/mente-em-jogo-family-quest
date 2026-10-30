DROP POLICY IF EXISTS "plans public read" ON public.plans;
CREATE POLICY "plans public read" ON public.plans FOR SELECT TO anon, authenticated USING (active = true);

DROP POLICY IF EXISTS "activity skills read" ON public.activity_skills;
CREATE POLICY "activity skills read" ON public.activity_skills FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.activities a WHERE a.id = activity_skills.activity_id));

DROP POLICY IF EXISTS "engines read" ON public.game_engines;
CREATE POLICY "engines read" ON public.game_engines FOR SELECT TO authenticated
USING (enabled = true OR public.has_role(auth.uid(), 'admin'::app_role));