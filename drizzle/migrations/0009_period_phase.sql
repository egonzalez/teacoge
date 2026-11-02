ALTER TABLE public.period_logs ADD COLUMN IF NOT EXISTS phase text CHECK (phase IN ('START','MIDDLE','END'));
WITH ordered AS (
  SELECT id, patient_id, period_end,
    LAG(period_end IS NOT NULL) OVER (PARTITION BY patient_id ORDER BY period_start) AS prev_ended,
    ROW_NUMBER() OVER (PARTITION BY patient_id ORDER BY period_start) AS rn
  FROM public.period_logs
)
UPDATE public.period_logs p SET phase = CASE
  WHEN o.rn = 1 OR o.prev_ended THEN 'START'
  WHEN o.period_end IS NOT NULL THEN 'END'
  ELSE 'MIDDLE' END
FROM ordered o WHERE o.id = p.id;
COMMENT ON COLUMN public.period_logs.period_end IS 'DEPRECATED: each record is one day; phase START/MIDDLE/END marks the cycle';