ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS sensory_difficulties jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE public.medication_plan (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  medication_name text NOT NULL,
  dose text,
  schedule_time text,
  start_date date,
  end_date date,
  side_effects text,
  notes text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medication_plan TO authenticated;
GRANT ALL ON public.medication_plan TO service_role;

ALTER TABLE public.medication_plan ENABLE ROW LEVEL SECURITY;

CREATE POLICY plan_select ON public.medication_plan
  FOR SELECT TO authenticated
  USING (private.can_read_patient(patient_id));

CREATE POLICY plan_write ON public.medication_plan
  FOR ALL TO authenticated
  USING (private.can_write_patient(patient_id))
  WITH CHECK (private.can_write_patient(patient_id));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$
LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_medication_plan_updated_at
  BEFORE UPDATE ON public.medication_plan
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION private.is_guardian(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = _user_id AND p.role = 'FAMILY'
  ) OR private.has_platform_role(_user_id, 'ADMIN');
$$;

REVOKE ALL ON FUNCTION private.is_guardian(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_guardian(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS patients_insert ON public.patients;
CREATE POLICY patients_insert ON public.patients
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND private.is_guardian(auth.uid()));

DROP POLICY IF EXISTS patients_select ON public.patients;
CREATE POLICY patients_select ON public.patients
  FOR SELECT TO authenticated
  USING (private.can_read_patient(id) OR private.has_platform_role(auth.uid(), 'ADMIN'));