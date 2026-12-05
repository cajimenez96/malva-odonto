-- S17: one account per doctor. Every movement (cargo/pago) belongs to a doctor;
-- a patient has a separate balance with each doctor. Reading stays clinic-wide,
-- writing is limited to the doctor's own account.

-- 1. doctor_id: add nullable, backfill from registered_by, then enforce NOT NULL.
ALTER TABLE public.account_movements
  ADD COLUMN doctor_id UUID REFERENCES public.profiles(id);

UPDATE public.account_movements SET doctor_id = registered_by WHERE doctor_id IS NULL;

ALTER TABLE public.account_movements ALTER COLUMN doctor_id SET NOT NULL;

CREATE INDEX idx_movements_patient_doctor
  ON public.account_movements (patient_id, doctor_id);

-- 2. RLS. Before: one FOR ALL policy "movements_all_authenticated" (any authenticated
--    user could read, insert, update and delete any movement).
--    After: SELECT for every authenticated user; INSERT only by an odontologa and only
--    into her own account. No UPDATE/DELETE policy exists, so movements are immutable
--    for clients (RLS denies by default).
DROP POLICY "movements_all_authenticated" ON public.account_movements;

CREATE POLICY "movements_select_authenticated" ON public.account_movements
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "movements_insert_own_account" ON public.account_movements
  FOR INSERT TO authenticated
  WITH CHECK (
    doctor_id = auth.uid()
    AND registered_by = auth.uid()
    AND public.get_my_role() = 'odontologa'
  );

-- 3. Balance per (patient, doctor). The column set changes, so the view is recreated.
--    security_invoker keeps RLS of the caller (same as the previous view).
DROP VIEW public.patient_balances;

CREATE VIEW public.patient_balances WITH (security_invoker = true) AS
SELECT
  patient_id,
  doctor_id,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE 0 END), 0) AS total_charges,
  COALESCE(SUM(CASE WHEN type = 'pago' THEN amount ELSE 0 END), 0) AS total_payments,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE -amount END), 0) AS balance
FROM public.account_movements
GROUP BY patient_id, doctor_id;

-- 4. The evolution RPC now books the fee into the calling doctor's account.
CREATE OR REPLACE FUNCTION public.create_evolution_with_charge(
  p_patient_id UUID,
  p_evolution_date DATE,
  p_tooth_number TEXT,
  p_lesion_location TEXT,
  p_treatment TEXT,
  p_rx_notes TEXT,
  p_observations TEXT,
  p_fee NUMERIC
)
RETURNS public.clinical_evolutions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_evolution public.clinical_evolutions;
BEGIN
  INSERT INTO public.clinical_evolutions (
    patient_id, doctor_id, evolution_date, tooth_number,
    lesion_location, treatment, rx_notes, observations
  )
  VALUES (
    p_patient_id, auth.uid(), COALESCE(p_evolution_date, CURRENT_DATE), p_tooth_number,
    p_lesion_location, p_treatment, p_rx_notes, p_observations
  )
  RETURNING * INTO v_evolution;

  IF p_fee IS NOT NULL AND p_fee <> 0 THEN
    -- A non-positive fee violates account_movements CHECK (amount > 0) and rolls back everything.
    INSERT INTO public.account_movements (
      patient_id, doctor_id, evolution_id, registered_by, movement_date, type, amount, description
    )
    VALUES (
      p_patient_id, auth.uid(), v_evolution.id, auth.uid(), v_evolution.evolution_date, 'cargo', p_fee,
      'Evolución: ' || p_treatment
    );
  END IF;

  RETURN v_evolution;
END;
$$;

REVOKE ALL ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;
REVOKE ALL ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM anon;
