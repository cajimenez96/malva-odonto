-- MAL-18: the 'administrador' role only manages users. It must not read or write any
-- clinical data. Doctor / secretaria behavior and payment rules are unchanged.

-- 1. Helper: active clinical user (odontologa or secretaria). SECURITY DEFINER so the
--    lookup is not itself subject to the profiles policies.
CREATE OR REPLACE FUNCTION public.is_clinical_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_active
      AND role IN ('odontologa', 'secretaria')
  );
$$;

REVOKE ALL ON FUNCTION public.is_clinical_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_clinical_user() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_clinical_user() TO authenticated;

-- 2. Policies that used USING (true) now require a clinical user.
--    Policies already gated by role = 'odontologa' / 'secretaria' (appointments
--    insert/update/delete, odontograms, evolutions, files, movements insert) exclude
--    the administrador as they are.
DROP POLICY "patients_all_authenticated" ON public.patients;
CREATE POLICY "patients_clinical_only" ON public.patients
  FOR ALL TO authenticated
  USING (public.is_clinical_user())
  WITH CHECK (public.is_clinical_user());

DROP POLICY "appointments_select_all" ON public.appointments;
CREATE POLICY "appointments_select_clinical" ON public.appointments
  FOR SELECT TO authenticated USING (public.is_clinical_user());

-- patient_balances is a security_invoker view over account_movements: it follows this policy.
DROP POLICY "movements_select_authenticated" ON public.account_movements;
CREATE POLICY "movements_select_clinical" ON public.account_movements
  FOR SELECT TO authenticated USING (public.is_clinical_user());

-- 3. The evolution RPC explicitly refuses non-doctors (RLS would also reject the insert).
CREATE OR REPLACE FUNCTION public.create_evolution_with_charge(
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
  IF public.get_my_role() IS DISTINCT FROM 'odontologa' THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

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

-- 4. Only an administrador (or the service role / direct DB access, where auth.uid() is
--    NULL) may change `role` or `is_active`. Profiles have no UPDATE policy today; this
--    trigger keeps the rule safe when own-profile editing (MAL-19) is added.
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND auth.uid() IS NOT NULL
     AND public.get_my_role() IS DISTINCT FROM 'administrador' THEN
    RAISE EXCEPTION 'only_admin_can_change_role_or_status' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_guard_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privileged_columns();
