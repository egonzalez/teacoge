-- Run with psql variables parent_id, nonparent_id, patient_id.
-- All checks are rolled back; both users must already have access to the patient.
BEGIN;
SELECT set_config('test.patient_id', :'patient_id', true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', :'parent_id', true);
DO $$
BEGIN
  IF NOT public.is_parent_profile() THEN RAISE EXCEPTION 'Parent identity rejected'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.medication_logs WHERE patient_id = current_setting('test.patient_id')::uuid) THEN
    RAISE EXCEPTION 'Parent cannot read existing medication';
  END IF;
  UPDATE public.patients SET sensory_notes = sensory_notes WHERE id = current_setting('test.patient_id')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Parent cannot edit child profile'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub', :'nonparent_id', true);
DO $$
BEGIN
  IF public.is_parent_profile() THEN RAISE EXCEPTION 'Nonparent has parent identity'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.patients WHERE id = current_setting('test.patient_id')::uuid) THEN
    RAISE EXCEPTION 'Test must use a nonparent with patient read access';
  END IF;
  IF EXISTS (SELECT 1 FROM public.medication_logs WHERE patient_id = current_setting('test.patient_id')::uuid)
     OR EXISTS (SELECT 1 FROM public.medication_plan WHERE patient_id = current_setting('test.patient_id')::uuid)
     OR EXISTS (SELECT 1 FROM public.reminders WHERE patient_id = current_setting('test.patient_id')::uuid AND kind = 'MEDICATION') THEN
    RAISE EXCEPTION 'Nonparent can read medication';
  END IF;
  UPDATE public.patients SET sensory_notes = sensory_notes WHERE id = current_setting('test.patient_id')::uuid;
  IF FOUND THEN RAISE EXCEPTION 'Nonparent can edit child profile'; END IF;
END $$;
ROLLBACK;