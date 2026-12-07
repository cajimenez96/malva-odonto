-- MAL-26 / RF-34: void (anular) an account movement. Movements are never edited or
-- deleted; a void marks the row with who/when/why and excludes it from balances.

-- 1. Void audit columns: all set or all NULL, reason never blank.
ALTER TABLE public.account_movements
  ADD COLUMN voided_at TIMESTAMPTZ,
  ADD COLUMN voided_by UUID REFERENCES public.profiles(id),
  ADD COLUMN void_reason TEXT;

ALTER TABLE public.account_movements
  ADD CONSTRAINT chk_movement_void_consistent CHECK (
    (voided_at IS NULL AND voided_by IS NULL AND void_reason IS NULL)
    OR (
      voided_at IS NOT NULL AND voided_by IS NOT NULL
      AND void_reason IS NOT NULL AND length(btrim(void_reason)) > 0
    )
  );

-- 2. The table stays append-only for clients (no UPDATE policy). Voiding goes only
--    through this SECURITY DEFINER function, which is the real permission guard.
CREATE OR REPLACE FUNCTION public.void_account_movement(
  p_movement_id UUID,
  p_reason TEXT
)
RETURNS public.account_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reason TEXT := btrim(COALESCE(p_reason, ''));
  v_movement public.account_movements;
BEGIN
  IF auth.uid() IS NULL OR public.get_my_role() IS DISTINCT FROM 'odontologa' THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  IF v_reason = '' OR length(v_reason) > 500 THEN
    RAISE EXCEPTION 'invalid_reason' USING ERRCODE = '22023';
  END IF;

  -- Lock the row so two concurrent voids cannot both pass the check.
  SELECT * INTO v_movement
  FROM public.account_movements
  WHERE id = p_movement_id
  FOR UPDATE;

  -- Unknown id and someone else's account answer the same: no existence leak.
  IF NOT FOUND OR v_movement.doctor_id <> auth.uid() THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  IF v_movement.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'already_voided' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.account_movements
  SET voided_at = now(), voided_by = auth.uid(), void_reason = v_reason
  WHERE id = p_movement_id
  RETURNING * INTO v_movement;

  RETURN v_movement;
END;
$$;

REVOKE ALL ON FUNCTION public.void_account_movement(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.void_account_movement(UUID, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.void_account_movement(UUID, TEXT) TO authenticated;

-- 3. Balances ignore voided movements. Same columns; CREATE OR REPLACE keeps grants.
CREATE OR REPLACE VIEW public.patient_balances WITH (security_invoker = true) AS
SELECT
  patient_id,
  doctor_id,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE 0 END), 0) AS total_charges,
  COALESCE(SUM(CASE WHEN type = 'pago' THEN amount ELSE 0 END), 0) AS total_payments,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE -amount END), 0) AS balance
FROM public.account_movements
WHERE voided_at IS NULL
GROUP BY patient_id, doctor_id;
