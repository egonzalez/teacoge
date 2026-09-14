DROP POLICY IF EXISTS "patient_access_manage" ON public.patient_access;

CREATE POLICY "patient_access_manage" ON public.patient_access
FOR ALL
TO authenticated
USING (
  private.can_manage_patient_config(patient_id)
  AND (
    private.has_platform_role(auth.uid(), 'ADMIN'::public.platform_role)
    OR role <> 'ADMIN'::public.app_role
  )
)
WITH CHECK (
  private.can_manage_patient_config(patient_id)
  AND (
    private.has_platform_role(auth.uid(), 'ADMIN'::public.platform_role)
    OR role <> 'ADMIN'::public.app_role
  )
);