ALTER TABLE public.patient_invites ADD COLUMN relation text;
ALTER TABLE public.patient_invites ADD CONSTRAINT patient_invites_relation_check CHECK (relation IS NULL OR (role = 'FAMILY' AND relation IN ('MOTHER','FATHER')));
COMMENT ON COLUMN public.patient_invites.relation IS 'Distinción Madre/Padre para invitaciones familiares; no modifica el nivel de permiso.';