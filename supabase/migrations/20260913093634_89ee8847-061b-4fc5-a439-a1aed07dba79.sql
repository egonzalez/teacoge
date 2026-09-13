ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS sex text,
  ADD COLUMN IF NOT EXISTS enabled_kinds text[];

ALTER TABLE public.abc_events
  ADD COLUMN IF NOT EXISTS menstruation boolean;