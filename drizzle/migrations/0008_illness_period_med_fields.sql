ALTER TABLE public.medication_plan ADD COLUMN IF NOT EXISTS administration_route text;
ALTER TABLE public.period_logs ADD COLUMN IF NOT EXISTS mood text;
ALTER TABLE public.period_logs ADD COLUMN IF NOT EXISTS pain_medication text;

CREATE TABLE public.illness_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  illness text NOT NULL,
  symptoms text,
  fever numeric,
  medication text,
  illness_start timestamptz NOT NULL,
  illness_end timestamptz,
  notes text,
  latitude double precision,
  longitude double precision,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.illness_logs TO authenticated;
GRANT ALL ON public.illness_logs TO service_role;
ALTER TABLE public.illness_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY illness_logs_select_parents ON public.illness_logs FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.patient_access pa WHERE pa.patient_id = illness_logs.patient_id AND pa.user_id = auth.uid() AND pa.role = 'FAMILY')
  OR (EXISTS (SELECT 1 FROM public.patients p WHERE p.id = illness_logs.patient_id AND p.created_by = auth.uid())
      AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = auth.uid() AND pr.role = 'FAMILY')));
CREATE POLICY illness_logs_insert_parents ON public.illness_logs FOR INSERT TO authenticated WITH CHECK (
  created_by = auth.uid() AND (
  EXISTS (SELECT 1 FROM public.patient_access pa WHERE pa.patient_id = illness_logs.patient_id AND pa.user_id = auth.uid() AND pa.role = 'FAMILY' AND pa.can_write)
  OR (EXISTS (SELECT 1 FROM public.patients p WHERE p.id = illness_logs.patient_id AND p.created_by = auth.uid())
      AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = auth.uid() AND pr.role = 'FAMILY'))));
CREATE POLICY illness_logs_update_parents ON public.illness_logs FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.patient_access pa WHERE pa.patient_id = illness_logs.patient_id AND pa.user_id = auth.uid() AND pa.role = 'FAMILY' AND pa.can_write)
  OR (EXISTS (SELECT 1 FROM public.patients p WHERE p.id = illness_logs.patient_id AND p.created_by = auth.uid())
      AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = auth.uid() AND pr.role = 'FAMILY')));
CREATE POLICY illness_logs_delete_parents ON public.illness_logs FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.patient_access pa WHERE pa.patient_id = illness_logs.patient_id AND pa.user_id = auth.uid() AND pa.role = 'FAMILY' AND pa.can_write)
  OR (EXISTS (SELECT 1 FROM public.patients p WHERE p.id = illness_logs.patient_id AND p.created_by = auth.uid())
      AND EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = auth.uid() AND pr.role = 'FAMILY')));

ALTER PUBLICATION supabase_realtime ADD TABLE public.illness_logs;