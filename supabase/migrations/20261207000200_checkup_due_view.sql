-- MAL-29: one row per patient with at least one attended appointment, used to list
-- patients due for a check-up. security_invoker keeps the appointments RLS in force
-- (the administrador sees nothing).
CREATE OR REPLACE VIEW public.patient_last_visits WITH (security_invoker = true) AS
SELECT DISTINCT ON (a.patient_id)
  a.patient_id,
  a.start_time AS last_visit_at,
  a.doctor_id AS last_doctor_id,
  EXISTS (
    SELECT 1
    FROM public.appointments f
    WHERE f.patient_id = a.patient_id
      AND f.status <> 'cancelado'
      AND f.start_time > now()
  ) AS has_future_appointment
FROM public.appointments a
WHERE a.status = 'atendido'
ORDER BY a.patient_id, a.start_time DESC;

GRANT SELECT ON public.patient_last_visits TO authenticated;
