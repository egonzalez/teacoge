CREATE POLICY "patient_photos_read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'patient-photos' AND private.can_read_patient(((storage.foldername(name))[1])::uuid));

CREATE POLICY "patient_photos_insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'patient-photos' AND private.can_write_patient(((storage.foldername(name))[1])::uuid));

CREATE POLICY "patient_photos_update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'patient-photos' AND private.can_write_patient(((storage.foldername(name))[1])::uuid))
WITH CHECK (bucket_id = 'patient-photos' AND private.can_write_patient(((storage.foldername(name))[1])::uuid));

CREATE POLICY "patient_photos_delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'patient-photos' AND private.can_write_patient(((storage.foldername(name))[1])::uuid));