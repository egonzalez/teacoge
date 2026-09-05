ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS surname text;

ALTER TABLE public.patient_access ADD COLUMN IF NOT EXISTS role app_role NOT NULL DEFAULT 'FAMILY'::app_role;