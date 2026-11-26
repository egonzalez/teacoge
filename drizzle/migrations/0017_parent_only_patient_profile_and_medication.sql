CREATE OR REPLACE FUNCTION public.is_parent_profile()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = (select auth.uid()) AND role = 'FAMILY'::public.app_role AND relation IN ('MOTHER', 'FATHER'));
$$;
REVOKE ALL ON FUNCTION public.is_parent_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_parent_profile() TO authenticated, service_role;
CREATE POLICY patients_parents_update ON public.patients AS RESTRICTIVE FOR UPDATE TO authenticated
USING ((select public.is_parent_profile())) WITH CHECK ((select public.is_parent_profile()));
CREATE POLICY medication_parents_access ON public.medication_logs AS RESTRICTIVE FOR ALL TO authenticated
USING ((select public.is_parent_profile())) WITH CHECK ((select public.is_parent_profile()));
CREATE POLICY medication_plan_parents_read ON public.medication_plan AS RESTRICTIVE FOR SELECT TO authenticated
USING ((select public.is_parent_profile()));
CREATE POLICY reminders_parent_medication ON public.reminders AS RESTRICTIVE FOR ALL TO authenticated
USING (kind <> 'MEDICATION' OR (select public.is_parent_profile()))
WITH CHECK (kind <> 'MEDICATION' OR (select public.is_parent_profile()));