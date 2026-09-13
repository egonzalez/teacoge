CREATE OR REPLACE FUNCTION public.prevent_profile_role_self_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND auth.uid() IS NOT NULL
     AND NOT private.has_platform_role(auth.uid(), 'ADMIN')
     AND NOT private.has_platform_role(auth.uid(), 'ADMIN_LIMITED') THEN
    NEW.role := OLD.role;
  END IF;
  RETURN NEW;
END;
$function$;