-- Allow only authenticated school administrators to edit attendance records.
-- This is required when an existing day's attendance status is changed.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'attendance_records'
      AND policyname = 'attendance_records_admin_update'
  ) THEN
    CREATE POLICY attendance_records_admin_update
      ON public.attendance_records
      FOR UPDATE
      TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END
$$;
