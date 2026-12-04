-- Atomic creation of a clinical evolution plus its optional "cargo" movement.
-- SECURITY INVOKER: RLS applies (only odontologas can insert evolutions, doctor_id = auth.uid()).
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
      patient_id, evolution_id, registered_by, movement_date, type, amount, description
    )
    VALUES (
      p_patient_id, v_evolution.id, auth.uid(), v_evolution.evolution_date, 'cargo', p_fee,
      'Evolución: ' || p_treatment
    );
  END IF;

  RETURN v_evolution;
END;
$$;

REVOKE ALL ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;
-- Supabase default privileges grant EXECUTE to anon; only signed-in users may call this.
REVOKE ALL ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM anon;
