CREATE TABLE public.patient_pictograms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  label text NOT NULL,
  phrase text NOT NULL,
  arasaac_id integer,
  position integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_pictograms TO authenticated;
GRANT ALL ON public.patient_pictograms TO service_role;
ALTER TABLE public.patient_pictograms ENABLE ROW LEVEL SECURITY;
CREATE POLICY patient_pictograms_select ON public.patient_pictograms FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY patient_pictograms_insert ON public.patient_pictograms FOR INSERT TO authenticated WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY patient_pictograms_update ON public.patient_pictograms FOR UPDATE TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));
CREATE POLICY patient_pictograms_delete ON public.patient_pictograms FOR DELETE TO authenticated USING (private.can_write_patient(patient_id));
CREATE TRIGGER patient_pictograms_updated_at BEFORE UPDATE ON public.patient_pictograms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.pictogram_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  timestamp timestamptz NOT NULL DEFAULT now(),
  label text NOT NULL,
  phrase text NOT NULL,
  arasaac_id integer,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pictogram_logs TO authenticated;
GRANT ALL ON public.pictogram_logs TO service_role;
ALTER TABLE public.pictogram_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY pictogram_logs_select ON public.pictogram_logs FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY pictogram_logs_insert ON public.pictogram_logs FOR INSERT TO authenticated WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY pictogram_logs_update ON public.pictogram_logs FOR UPDATE TO authenticated USING (private.can_manage_patient_config(patient_id)) WITH CHECK (private.can_manage_patient_config(patient_id));
CREATE POLICY pictogram_logs_delete ON public.pictogram_logs FOR DELETE TO authenticated USING (private.can_manage_patient_config(patient_id));
CREATE INDEX patient_pictograms_patient_idx ON public.patient_pictograms(patient_id, position);
CREATE INDEX pictogram_logs_patient_time_idx ON public.pictogram_logs(patient_id, timestamp DESC);