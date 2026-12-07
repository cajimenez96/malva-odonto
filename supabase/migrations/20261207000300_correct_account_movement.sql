-- MAL-30 / RF-37: correct (corregir) an account movement. Movements are never edited;
-- a correction voids the original (reason "Corregido") and inserts a replacement of
-- the same type, in ONE atomic operation (any failure rolls both back).
CREATE OR REPLACE FUNCTION public.correct_account_movement(
  p_movement_id UUID,
  p_movement_date DATE,
  p_amount NUMERIC,
  p_payment_method public.payment_method,
  p_description TEXT,
  p_notes TEXT
)
RETURNS public.account_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_description TEXT := btrim(COALESCE(p_description, ''));
  v_notes TEXT := NULLIF(btrim(COALESCE(p_notes, '')), '');
  v_original public.account_movements;
  v_new public.account_movements;
BEGIN
  IF auth.uid() IS NULL OR public.get_my_role() IS DISTINCT FROM 'odontologa' THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- Lock the row so two concurrent corrections cannot both pass the check.
  SELECT * INTO v_original
  FROM public.account_movements
  WHERE id = p_movement_id
  FOR UPDATE;

  -- Unknown id and someone else's account answer the same: no existence leak.
  IF NOT FOUND OR v_original.doctor_id <> auth.uid() THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  IF v_original.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'already_voided' USING ERRCODE = 'P0001';
  END IF;

  IF length(v_description) > 500 OR length(COALESCE(v_notes, '')) > 1000 THEN
    RAISE EXCEPTION 'invalid_description' USING ERRCODE = '22023';
  END IF;

  IF v_original.type = 'pago' THEN
    IF p_payment_method IS NULL THEN
      RAISE EXCEPTION 'invalid_payment_method' USING ERRCODE = '22023';
    END IF;
    IF v_description = '' THEN
      v_description := 'Pago';
    END IF;
    -- The payment form has no notes field: keep the original's.
    v_notes := v_original.notes;
  ELSE
    p_payment_method := NULL;
    IF v_description = '' THEN
      RAISE EXCEPTION 'invalid_description' USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.account_movements
  SET voided_at = now(), voided_by = auth.uid(), void_reason = 'Corregido'
  WHERE id = p_movement_id;

  INSERT INTO public.account_movements (
    patient_id, doctor_id, type, movement_date, amount, payment_method,
    description, notes, evolution_id, registered_by
  )
  VALUES (
    v_original.patient_id, v_original.doctor_id, v_original.type, p_movement_date,
    p_amount, p_payment_method, v_description, v_notes, v_original.evolution_id,
    auth.uid()
  )
  RETURNING * INTO v_new;

  RETURN v_new;
END;
$$;

REVOKE ALL ON FUNCTION public.correct_account_movement(UUID, DATE, NUMERIC, public.payment_method, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.correct_account_movement(UUID, DATE, NUMERIC, public.payment_method, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.correct_account_movement(UUID, DATE, NUMERIC, public.payment_method, TEXT, TEXT) TO authenticated;
