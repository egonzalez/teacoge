CREATE TABLE IF NOT EXISTS public.period_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL DEFAULT now(),
  period_end timestamptz,
  flow text,
  pain integer,
  notes text,
  latitude double precision,
  longitude double precision,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.period_logs TO authenticated;
GRANT ALL ON public.period_logs TO service_role;

ALTER TABLE public.period_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY period_select ON public.period_logs FOR SELECT TO authenticated
USING (private.can_read_patient(patient_id));
CREATE POLICY period_insert ON public.period_logs FOR INSERT TO authenticated
WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY period_update ON public.period_logs FOR UPDATE TO authenticated
USING (private.can_manage_patient_config(patient_id)) WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY period_delete ON public.period_logs FOR DELETE TO authenticated
USING (private.can_manage_patient_config(patient_id));

CREATE TRIGGER update_period_logs_updated_at BEFORE UPDATE ON public.period_logs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();