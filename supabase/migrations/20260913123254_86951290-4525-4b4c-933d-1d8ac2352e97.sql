UPDATE public.profiles p
SET role = 'ADMIN'
WHERE EXISTS (
  SELECT 1 FROM public.user_roles ur
  WHERE ur.user_id = p.id AND ur.role IN ('ADMIN','ADMIN_LIMITED')
);