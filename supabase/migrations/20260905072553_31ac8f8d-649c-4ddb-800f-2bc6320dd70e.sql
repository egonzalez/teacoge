ALTER TABLE public.abc_events
  ADD COLUMN IF NOT EXISTS triggers text,
  ADD COLUMN IF NOT EXISTS regulation text;

CREATE TABLE public.patient_invites (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  email text,
  role app_role NOT NULL DEFAULT 'FAMILY',
  can_read boolean NOT NULL DEFAULT true,
  can_write boolean NOT NULL DEFAULT true,
  can_view_analytics boolean NOT NULL DEFAULT false,
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + interval '30 days'),
  accepted_by uuid,
  accepted_at timestamp with time zone,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_invites TO authenticated;
GRANT ALL ON public.patient_invites TO service_role;

ALTER TABLE public.patient_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invites_owner_manage" ON public.patient_invites
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_invites.patient_id AND p.created_by = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_invites.patient_id AND p.created_by = auth.uid()));

CREATE INDEX patient_invites_patient_id_idx ON public.patient_invites (patient_id);