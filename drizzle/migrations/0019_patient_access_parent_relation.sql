ALTER TABLE public.patient_access ADD COLUMN relation text;
ALTER TABLE public.patient_access ADD CONSTRAINT patient_access_relation_check CHECK (relation IS NULL OR (role = 'FAMILY' AND relation IN ('MOTHER','FATHER')));
COMMENT ON COLUMN public.patient_access.relation IS 'Parentesco familiar de este acceso, distinto del perfil general de la cuenta.';
CREATE OR REPLACE FUNCTION public.complete_verified_invitation(p_token text, p_user_id uuid)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  PERFORM 1 FROM public.invitation_verifications WHERE token = p_token AND activation_started_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation verification required'; END IF;
  INSERT INTO public.patient_access(patient_id, user_id, can_read, can_write, can_view_analytics, role, relation)
    SELECT patient_id, p_user_id, can_read, can_write, can_view_analytics, role, relation FROM public.patient_invites
    WHERE code = p_token AND accepted_at IS NULL AND expires_at > now()
    ON CONFLICT (patient_id, user_id) DO UPDATE SET can_read = EXCLUDED.can_read, can_write = EXCLUDED.can_write, can_view_analytics = EXCLUDED.can_view_analytics, role = EXCLUDED.role, relation = EXCLUDED.relation;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RAISE EXCEPTION 'Invitation no longer available'; END IF;
  UPDATE public.patient_invites SET accepted_at = now(), accepted_by = p_user_id WHERE code = p_token AND accepted_at IS NULL;
  UPDATE public.profiles SET activated_at = coalesce(activated_at, now()) WHERE id = p_user_id;
  DELETE FROM public.invitation_verifications WHERE token = p_token;
  RETURN n;
END; $function$;
REVOKE ALL ON FUNCTION public.complete_verified_invitation(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_verified_invitation(text, uuid) TO service_role;