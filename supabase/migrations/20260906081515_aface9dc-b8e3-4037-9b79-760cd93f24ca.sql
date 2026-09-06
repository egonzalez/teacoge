CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM public, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.has_platform_role(_user_id uuid, _role public.platform_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION private.can_read_patient(_patient_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.patients p WHERE p.id = _patient_id AND p.created_by = auth.uid())
      OR EXISTS (SELECT 1 FROM public.patient_access a WHERE a.patient_id = _patient_id AND a.user_id = auth.uid() AND a.can_read)
      OR private.has_platform_role(auth.uid(), 'ADMIN');
$$;

CREATE OR REPLACE FUNCTION private.can_write_patient(_patient_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.patients p WHERE p.id = _patient_id AND p.created_by = auth.uid())
      OR EXISTS (SELECT 1 FROM public.patient_access a WHERE a.patient_id = _patient_id AND a.user_id = auth.uid() AND a.can_write)
      OR private.has_platform_role(auth.uid(), 'ADMIN');
$$;

REVOKE ALL ON FUNCTION private.has_platform_role(uuid, public.platform_role) FROM public;
REVOKE ALL ON FUNCTION private.can_read_patient(uuid) FROM public;
REVOKE ALL ON FUNCTION private.can_write_patient(uuid) FROM public;
GRANT EXECUTE ON FUNCTION private.has_platform_role(uuid, public.platform_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_read_patient(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_write_patient(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS abc_select ON public.abc_events;
DROP POLICY IF EXISTS abc_write ON public.abc_events;
CREATE POLICY abc_select ON public.abc_events FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY abc_write ON public.abc_events FOR ALL TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));

DROP POLICY IF EXISTS meal_select ON public.meal_logs;
DROP POLICY IF EXISTS meal_write ON public.meal_logs;
CREATE POLICY meal_select ON public.meal_logs FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY meal_write ON public.meal_logs FOR ALL TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));

DROP POLICY IF EXISTS med_select ON public.medication_logs;
DROP POLICY IF EXISTS med_write ON public.medication_logs;
CREATE POLICY med_select ON public.medication_logs FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY med_write ON public.medication_logs FOR ALL TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));

DROP POLICY IF EXISTS sleep_select ON public.sleep_logs;
DROP POLICY IF EXISTS sleep_write ON public.sleep_logs;
CREATE POLICY sleep_select ON public.sleep_logs FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY sleep_write ON public.sleep_logs FOR ALL TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));

DROP POLICY IF EXISTS sph_select ON public.sphincter_logs;
DROP POLICY IF EXISTS sph_write ON public.sphincter_logs;
CREATE POLICY sph_select ON public.sphincter_logs FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY sph_write ON public.sphincter_logs FOR ALL TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));

DROP POLICY IF EXISTS well_select ON public.wellbeing_logs;
DROP POLICY IF EXISTS well_write ON public.wellbeing_logs;
CREATE POLICY well_select ON public.wellbeing_logs FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY well_write ON public.wellbeing_logs FOR ALL TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));

DROP POLICY IF EXISTS patients_select ON public.patients;
DROP POLICY IF EXISTS patients_update ON public.patients;
DROP POLICY IF EXISTS patients_delete ON public.patients;
CREATE POLICY patients_select ON public.patients FOR SELECT TO authenticated USING (private.can_read_patient(id));
CREATE POLICY patients_update ON public.patients FOR UPDATE TO authenticated USING (private.can_write_patient(id)) WITH CHECK (private.can_write_patient(id));
CREATE POLICY patients_delete ON public.patients FOR DELETE TO authenticated USING (created_by = auth.uid() OR private.has_platform_role(auth.uid(), 'ADMIN'));

DROP POLICY IF EXISTS user_roles_admin_manage ON public.user_roles;
DROP POLICY IF EXISTS user_roles_select_own ON public.user_roles;
CREATE POLICY user_roles_admin_manage ON public.user_roles FOR ALL TO authenticated USING (private.has_platform_role(auth.uid(), 'ADMIN')) WITH CHECK (private.has_platform_role(auth.uid(), 'ADMIN'));
CREATE POLICY user_roles_select_own ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR private.has_platform_role(auth.uid(), 'ADMIN'));

DROP FUNCTION IF EXISTS public.can_read_patient(uuid);
DROP FUNCTION IF EXISTS public.can_write_patient(uuid);
DROP FUNCTION IF EXISTS public.has_platform_role(uuid, public.platform_role);

GRANT SELECT ON public.password_history TO authenticated;
GRANT ALL ON public.password_history TO service_role;
DROP POLICY IF EXISTS password_history_select_own ON public.password_history;
CREATE POLICY password_history_select_own ON public.password_history FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS invites_invitee_select ON public.patient_invites;
CREATE POLICY invites_invitee_select ON public.patient_invites FOR SELECT TO authenticated
USING (
  accepted_by = auth.uid()
  OR (email IS NOT NULL AND lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) AND expires_at > now())
);