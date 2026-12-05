-- MAL-21 attended flow: link an evolution to the appointment it came from, and give
-- account movements an optional free-text description ("notes").

-- 1. One evolution per appointment (clinical_evolutions.appointment_id already exists).
CREATE UNIQUE INDEX uq_evolutions_appointment
  ON public.clinical_evolutions (appointment_id)
  WHERE appointment_id IS NOT NULL;

-- 2. Optional description for charges (secondary text in the movements list).
ALTER TABLE public.account_movements
  ADD COLUMN notes TEXT,
  ADD CONSTRAINT chk_movement_notes_length CHECK (notes IS NULL OR char_length(notes) <= 1000);

-- 3. The evolution RPC accepts the originating appointment. The old 8-arg signature is
--    dropped so no ambiguous overload remains. Still SECURITY INVOKER: RLS applies.
DROP FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC);

CREATE FUNCTION public.create_evolution_with_charge(
  p_patient_id UUID,
  p_evolution_date DATE,
  p_tooth_number TEXT,
  p_lesion_location TEXT,
  p_treatment TEXT,
  p_rx_notes TEXT,
  p_observations TEXT,
  p_fee NUMERIC,
  p_appointment_id UUID DEFAULT NULL
)
RETURNS public.clinical_evolutions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_evolution public.clinical_evolutions;
BEGIN
  -- The appointment must belong to this patient and to the calling doctor.
  IF p_appointment_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.id = p_appointment_id
      AND a.patient_id = p_patient_id
      AND a.doctor_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'appointment_mismatch' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.clinical_evolutions (
    patient_id, doctor_id, appointment_id, evolution_date, tooth_number,
    lesion_location, treatment, rx_notes, observations
  )
  VALUES (
    p_patient_id, auth.uid(), p_appointment_id, COALESCE(p_evolution_date, CURRENT_DATE), p_tooth_number,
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

REVOKE ALL ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.create_evolution_with_charge(UUID, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, UUID) FROM anon;
