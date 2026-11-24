CREATE POLICY plan_parents_insert ON public.medication_plan AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'FAMILY' AND p.relation IN ('MOTHER','FATHER')));
CREATE POLICY plan_parents_update ON public.medication_plan AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'FAMILY' AND p.relation IN ('MOTHER','FATHER')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'FAMILY' AND p.relation IN ('MOTHER','FATHER')));
CREATE POLICY plan_parents_delete ON public.medication_plan AS RESTRICTIVE FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'FAMILY' AND p.relation IN ('MOTHER','FATHER')));