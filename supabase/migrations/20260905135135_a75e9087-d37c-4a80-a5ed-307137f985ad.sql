CREATE TYPE public.platform_role AS ENUM ('ADMIN', 'MEMBER');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.platform_role NOT NULL DEFAULT 'MEMBER',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_platform_role(_user_id uuid, _role public.platform_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE POLICY user_roles_select_own ON public.user_roles
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_platform_role(auth.uid(), 'ADMIN'));

CREATE POLICY user_roles_admin_manage ON public.user_roles
FOR ALL TO authenticated
USING (public.has_platform_role(auth.uid(), 'ADMIN'))
WITH CHECK (public.has_platform_role(auth.uid(), 'ADMIN'));

GRANT INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;

CREATE OR REPLACE FUNCTION public.can_read_patient(_patient_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.patients p WHERE p.id = _patient_id AND p.created_by = auth.uid())
      OR EXISTS (SELECT 1 FROM public.patient_access a WHERE a.patient_id = _patient_id AND a.user_id = auth.uid() AND a.can_read)
      OR public.has_platform_role(auth.uid(), 'ADMIN');
$$;

CREATE OR REPLACE FUNCTION public.can_write_patient(_patient_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.patients p WHERE p.id = _patient_id AND p.created_by = auth.uid())
      OR EXISTS (SELECT 1 FROM public.patient_access a WHERE a.patient_id = _patient_id AND a.user_id = auth.uid() AND a.can_write)
      OR public.has_platform_role(auth.uid(), 'ADMIN');
$$;

DROP POLICY IF EXISTS patients_delete ON public.patients;
CREATE POLICY patients_delete ON public.patients
FOR DELETE TO authenticated
USING (created_by = auth.uid() OR public.has_platform_role(auth.uid(), 'ADMIN'));

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'ADMIN'::public.platform_role FROM auth.users
ON CONFLICT (user_id, role) DO NOTHING;