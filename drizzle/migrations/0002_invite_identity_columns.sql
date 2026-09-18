ALTER TABLE public.patient_invites
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS surname text;