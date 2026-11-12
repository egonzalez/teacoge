ALTER TABLE public.illness_logs ADD COLUMN IF NOT EXISTS phase text;
ALTER TABLE public.illness_logs ADD CONSTRAINT illness_logs_phase_check CHECK (phase IS NULL OR phase IN ('START', 'MIDDLE', 'END'));
COMMENT ON COLUMN public.illness_logs.phase IS 'Daily illness stage; NULL preserves legacy start/end episode records.';