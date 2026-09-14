-- La pauta de medicación solo es visible para quien puede gestionar la configuración (familia/admin)
DROP POLICY IF EXISTS plan_select ON public.medication_plan;
CREATE POLICY plan_select ON public.medication_plan
  FOR SELECT TO authenticated
  USING (private.can_manage_patient_config(patient_id));

-- Edición de la ficha: familia/admin todo; permiso de Edición, todo menos identidad
DROP POLICY IF EXISTS patients_update ON public.patients;
CREATE POLICY patients_update ON public.patients
  FOR UPDATE TO authenticated
  USING (private.can_manage_patient_config(id) OR private.can_write_patient(id))
  WITH CHECK (private.can_manage_patient_config(id) OR private.can_write_patient(id));

CREATE OR REPLACE FUNCTION public.prevent_patient_identity_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT private.can_manage_patient_config(OLD.id) THEN
    NEW.first_name := OLD.first_name;
    NEW.sex := OLD.sex;
    NEW.created_by := OLD.created_by;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_patient_identity_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS patients_no_identity_change ON public.patients;
CREATE TRIGGER patients_no_identity_change
  BEFORE UPDATE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.prevent_patient_identity_change();