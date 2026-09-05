ALTER TABLE public.patient_invites DROP CONSTRAINT IF EXISTS patient_invites_code_key;
CREATE UNIQUE INDEX IF NOT EXISTS patient_invites_code_patient_key ON public.patient_invites (code, patient_id);
CREATE INDEX IF NOT EXISTS patient_invites_code_idx ON public.patient_invites (code);