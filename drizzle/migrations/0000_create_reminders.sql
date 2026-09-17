CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  title text NOT NULL,
  kind text NOT NULL DEFAULT 'ROUTINE',
  time_of_day text NOT NULL,
  weekdays smallint[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  note text,
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reminders TO authenticated;
GRANT ALL ON public.reminders TO service_role;

ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY reminders_select ON public.reminders
  FOR SELECT TO authenticated
  USING (private.can_read_patient(patient_id));

CREATE POLICY reminders_insert ON public.reminders
  FOR INSERT TO authenticated
  WITH CHECK (private.can_manage_patient_config(patient_id));

CREATE POLICY reminders_update ON public.reminders
  FOR UPDATE TO authenticated
  USING (private.can_manage_patient_config(patient_id))
  WITH CHECK (private.can_manage_patient_config(patient_id));

CREATE POLICY reminders_delete ON public.reminders
  FOR DELETE TO authenticated
  USING (private.can_manage_patient_config(patient_id));

CREATE TRIGGER update_reminders_updated_at
  BEFORE UPDATE ON public.reminders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX reminders_patient_idx ON public.reminders (patient_id);