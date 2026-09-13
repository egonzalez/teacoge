DROP POLICY IF EXISTS profiles_select_family_owners ON public.profiles;
CREATE POLICY profiles_select_family_owners ON public.profiles
FOR SELECT TO authenticated
USING (
  private.has_platform_role(auth.uid(), 'ADMIN')
  OR private.has_platform_role(auth.uid(), 'ADMIN_LIMITED')
  OR EXISTS (
    SELECT 1 FROM public.patients p
    JOIN public.patient_access pa ON pa.patient_id = p.id
    WHERE p.created_by = profiles.id
      AND pa.user_id = auth.uid()
      AND pa.can_read
  )
  OR EXISTS (
    SELECT 1 FROM public.patient_access mine
    JOIN public.patient_access theirs ON theirs.patient_id = mine.patient_id
    WHERE mine.user_id = auth.uid()
      AND mine.can_read
      AND theirs.user_id = profiles.id
  )
);