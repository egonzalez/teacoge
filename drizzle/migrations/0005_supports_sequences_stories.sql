CREATE TABLE public.visual_supports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('SEQUENCE','STORY')),
  title text NOT NULL,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visual_supports TO authenticated;
GRANT ALL ON public.visual_supports TO service_role;
ALTER TABLE public.visual_supports ENABLE ROW LEVEL SECURITY;
CREATE POLICY vs_select ON public.visual_supports FOR SELECT TO authenticated USING (private.can_read_patient(patient_id));
CREATE POLICY vs_insert ON public.visual_supports FOR INSERT TO authenticated WITH CHECK (private.can_write_patient(patient_id) AND created_by = auth.uid());
CREATE POLICY vs_update ON public.visual_supports FOR UPDATE TO authenticated USING (private.can_write_patient(patient_id)) WITH CHECK (private.can_write_patient(patient_id));
CREATE POLICY vs_delete ON public.visual_supports FOR DELETE TO authenticated USING (private.can_write_patient(patient_id));
CREATE TRIGGER vs_updated BEFORE UPDATE ON public.visual_supports FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['visual_supports','patients','medication_plan','reminders','patient_pictograms','abc_events','sphincter_logs','meal_logs','sleep_logs','medication_logs','period_logs','pictogram_logs','health_logs'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename=t) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP; END $$;