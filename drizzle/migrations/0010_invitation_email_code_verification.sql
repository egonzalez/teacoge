CREATE TABLE public.invitation_verifications (
  token text PRIMARY KEY,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  proof_hash text,
  verified_until timestamptz,
  activation_started_at timestamptz
);
GRANT ALL ON public.invitation_verifications TO service_role;
ALTER TABLE public.invitation_verifications ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.verify_invitation_code(p_token text, p_email text, p_code_hash text, p_proof_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE challenge public.invitation_verifications;
BEGIN
  SELECT * INTO challenge FROM public.invitation_verifications WHERE token = p_token FOR UPDATE;
  IF NOT FOUND OR challenge.attempts >= 5 OR challenge.activation_started_at IS NOT NULL THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.patient_invites WHERE code = p_token AND accepted_at IS NULL AND expires_at > now()) THEN RETURN false; END IF;
  IF challenge.code_hash <> p_code_hash OR NOT EXISTS (SELECT 1 FROM public.patient_invites WHERE code = p_token AND lower(email) = lower(p_email) AND accepted_at IS NULL AND expires_at > now()) THEN
    UPDATE public.invitation_verifications SET attempts = attempts + 1, proof_hash = NULL, verified_until = NULL WHERE token = p_token;
    RETURN false;
  END IF;
  UPDATE public.invitation_verifications SET proof_hash = p_proof_hash, verified_until = now() + interval '15 minutes' WHERE token = p_token;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.verify_invitation_code(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_invitation_code(text, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.consume_invitation_verification(p_token text, p_proof_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.invitation_verifications SET proof_hash = NULL, verified_until = NULL, activation_started_at = now()
  WHERE token = p_token AND proof_hash = p_proof_hash AND verified_until > now() AND attempts < 5 AND activation_started_at IS NULL
    AND EXISTS (SELECT 1 FROM public.patient_invites WHERE code = p_token AND accepted_at IS NULL AND expires_at > now());
  RETURN FOUND;
END; $$;
REVOKE ALL ON FUNCTION public.consume_invitation_verification(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_invitation_verification(text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.complete_verified_invitation(p_token text, p_user_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  PERFORM 1 FROM public.invitation_verifications WHERE token = p_token AND activation_started_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation verification required'; END IF;
  INSERT INTO public.patient_access(patient_id, user_id, can_read, can_write, can_view_analytics, role)
    SELECT patient_id, p_user_id, can_read, can_write, can_view_analytics, role FROM public.patient_invites
    WHERE code = p_token AND accepted_at IS NULL AND expires_at > now()
    ON CONFLICT (patient_id, user_id) DO UPDATE SET can_read = EXCLUDED.can_read, can_write = EXCLUDED.can_write, can_view_analytics = EXCLUDED.can_view_analytics, role = EXCLUDED.role;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RAISE EXCEPTION 'Invitation no longer available'; END IF;
  UPDATE public.patient_invites SET accepted_at = now(), accepted_by = p_user_id WHERE code = p_token AND accepted_at IS NULL;
  UPDATE public.profiles SET activated_at = coalesce(activated_at, now()) WHERE id = p_user_id;
  DELETE FROM public.invitation_verifications WHERE token = p_token;
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.complete_verified_invitation(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_verified_invitation(text, uuid) TO service_role;