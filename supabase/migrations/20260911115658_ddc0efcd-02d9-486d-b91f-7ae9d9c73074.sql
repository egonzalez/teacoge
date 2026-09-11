INSERT INTO public.user_roles (user_id, role)
VALUES ('966f9900-7522-457d-88b4-f8ae1004e514', 'ADMIN')
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.patient_access (patient_id, user_id, can_read, can_write, can_view_analytics, role)
SELECT pa.patient_id, '966f9900-7522-457d-88b4-f8ae1004e514', pa.can_read, pa.can_write, pa.can_view_analytics, pa.role
FROM public.patient_access pa
WHERE pa.user_id = '4fd0330e-782c-4a25-b100-dd3adb950279'
ON CONFLICT (patient_id, user_id) DO UPDATE
SET can_read = EXCLUDED.can_read,
    can_write = EXCLUDED.can_write,
    can_view_analytics = EXCLUDED.can_view_analytics,
    role = EXCLUDED.role;