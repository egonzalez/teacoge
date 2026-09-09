ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_path text;

CREATE OR REPLACE FUNCTION private.can_manage_patient_config(p_patient uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT private.has_platform_role(auth.uid(), 'ADMIN'::public.platform_role)
    OR (
      private.can_write_patient(p_patient)
      AND EXISTS (
        SELECT 1 FROM public.profiles pr
        WHERE pr.id = auth.uid() AND pr.role = 'FAMILY'::public.app_role
      )
    );
$$;

GRANT EXECUTE ON FUNCTION private.can_manage_patient_config(uuid) TO authenticated;

DROP POLICY IF EXISTS patients_update ON public.patients;
CREATE POLICY patients_update ON public.patients
FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(id))
WITH CHECK (private.can_manage_patient_config(id));

DROP POLICY IF EXISTS plan_write ON public.medication_plan;
CREATE POLICY plan_insert ON public.medication_plan
FOR INSERT TO authenticated
WITH CHECK (private.can_manage_patient_config(patient_id) AND created_by = auth.uid());
CREATE POLICY plan_update ON public.medication_plan
FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(patient_id))
WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY plan_delete ON public.medication_plan
FOR DELETE TO authenticated
USING (private.can_manage_patient_config(patient_id));

DROP POLICY IF EXISTS patient_access_manage ON public.patient_access;
CREATE POLICY patient_access_manage ON public.patient_access
FOR ALL TO authenticated
USING (private.can_manage_patient_config(patient_id))
WITH CHECK (private.can_manage_patient_config(patient_id));

DROP POLICY IF EXISTS abc_write ON public.abc_events;
CREATE POLICY abc_insert ON public.abc_events FOR INSERT TO authenticated
WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY abc_update ON public.abc_events FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(patient_id)) WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY abc_delete ON public.abc_events FOR DELETE TO authenticated
USING (private.can_manage_patient_config(patient_id));

DROP POLICY IF EXISTS meal_write ON public.meal_logs;
CREATE POLICY meal_insert ON public.meal_logs FOR INSERT TO authenticated
WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY meal_update ON public.meal_logs FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(patient_id)) WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY meal_delete ON public.meal_logs FOR DELETE TO authenticated
USING (private.can_manage_patient_config(patient_id));

DROP POLICY IF EXISTS med_write ON public.medication_logs;
CREATE POLICY med_insert ON public.medication_logs FOR INSERT TO authenticated
WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY med_update ON public.medication_logs FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(patient_id)) WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY med_delete ON public.medication_logs FOR DELETE TO authenticated
USING (private.can_manage_patient_config(patient_id));

DROP POLICY IF EXISTS sleep_write ON public.sleep_logs;
CREATE POLICY sleep_insert ON public.sleep_logs FOR INSERT TO authenticated
WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY sleep_update ON public.sleep_logs FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(patient_id)) WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY sleep_delete ON public.sleep_logs FOR DELETE TO authenticated
USING (private.can_manage_patient_config(patient_id));

DROP POLICY IF EXISTS sph_write ON public.sphincter_logs;
CREATE POLICY sph_insert ON public.sphincter_logs FOR INSERT TO authenticated
WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY sph_update ON public.sphincter_logs FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(patient_id)) WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY sph_delete ON public.sphincter_logs FOR DELETE TO authenticated
USING (private.can_manage_patient_config(patient_id));

CREATE POLICY user_photos_select_own ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'user-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY user_photos_insert_own ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'user-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY user_photos_update_own ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'user-photos' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'user-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY user_photos_delete_own ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'user-photos' AND (storage.foldername(name))[1] = auth.uid()::text);