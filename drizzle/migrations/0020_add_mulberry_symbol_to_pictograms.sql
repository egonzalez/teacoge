ALTER TABLE public.patient_pictograms ADD COLUMN IF NOT EXISTS symbol_id integer;
COMMENT ON COLUMN public.patient_pictograms.symbol_id IS 'Mulberry Symbols id (symbol-info.csv)';
COMMENT ON COLUMN public.patient_pictograms.arasaac_id IS 'DEPRECATED: replaced by symbol_id (Mulberry Symbols)';
COMMENT ON COLUMN public.pictogram_logs.arasaac_id IS 'DEPRECATED: ARASAAC is no longer used';