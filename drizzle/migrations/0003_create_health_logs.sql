CREATE TABLE public.health_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  timestamp timestamptz NOT NULL DEFAULT now(),
  notes text,
  fever numeric(4,1),
  medication text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_logs TO authenticated;
GRANT ALL ON public.health_logs TO service_role;

ALTER TABLE public.health_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY health_logs_select_parents ON public.health_logs
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.patient_access pa
    WHERE pa.patient_id = health_logs.patient_id
      AND pa.user_id = auth.uid()
      AND pa.role = 'FAMILY'
  )
  OR (
    EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.id = health_logs.patient_id AND p.created_by = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.profiles pr
      WHERE pr.id = auth.uid() AND pr.role = 'FAMILY'
    )
  )
);

CREATE POLICY health_logs_insert_parents ON public.health_logs
FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND (
    EXISTS (
      SELECT 1 FROM public.patient_access pa
      WHERE pa.patient_id = health_logs.patient_id
        AND pa.user_id = auth.uid()
        AND pa.role = 'FAMILY'
        AND pa.can_write
    )
    OR (
      EXISTS (
        SELECT 1 FROM public.patients p
        WHERE p.id = health_logs.patient_id AND p.created_by = auth.uid()
      )
      AND EXISTS (
        SELECT 1 FROM public.profiles pr
        WHERE pr.id = auth.uid() AND pr.role = 'FAMILY'
      )
    )
  )
);

CREATE POLICY health_logs_update_parents ON public.health_logs
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.patient_access pa
    WHERE pa.patient_id = health_logs.patient_id
      AND pa.user_id = auth.uid()
      AND pa.role = 'FAMILY'
      AND pa.can_write
  )
  OR (
    EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.id = health_logs.patient_id AND p.created_by = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.profiles pr
      WHERE pr.id = auth.uid() AND pr.role = 'FAMILY'
    )
  )
);

CREATE POLICY health_logs_delete_parents ON public.health_logs
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.patient_access pa
    WHERE pa.patient_id = health_logs.patient_id
      AND pa.user_id = auth.uid()
      AND pa.role = 'FAMILY'
      AND pa.can_write
  )
  OR (
    EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.id = health_logs.patient_id AND p.created_by = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.profiles pr
      WHERE pr.id = auth.uid() AND pr.role = 'FAMILY'
    )
  )
);

CREATE INDEX health_logs_patient_time_idx ON public.health_logs (patient_id, timestamp DESC);