REVOKE ALL ON FUNCTION public.has_platform_role(uuid, public.platform_role) FROM anon, public;
REVOKE ALL ON FUNCTION public.can_read_patient(uuid) FROM anon, public;
REVOKE ALL ON FUNCTION public.can_write_patient(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_platform_role(uuid, public.platform_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_read_patient(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_write_patient(uuid) TO authenticated, service_role;