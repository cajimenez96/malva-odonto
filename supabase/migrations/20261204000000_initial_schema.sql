-- ==========================================
-- 1. ENUMS
-- ==========================================
CREATE TYPE user_role AS ENUM ('odontologa', 'secretaria');

CREATE TYPE appointment_status AS ENUM (
  'pendiente',
  'confirmado',
  'atendido',
  'ausente',
  'cancelado'
);

CREATE TYPE movement_type AS ENUM ('cargo', 'pago');
CREATE TYPE payment_method AS ENUM ('efectivo', 'transferencia');

-- ==========================================
-- 2. TABLAS
-- ==========================================

-- Perfiles vinculados a auth.users
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'odontologa',
  calendar_color TEXT NOT NULL DEFAULT '#0ea5e9',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pacientes (compartidos por toda la clínica)
CREATE TABLE public.patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  last_name TEXT NOT NULL,
  first_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  alt_phone TEXT,
  dni TEXT UNIQUE,
  birth_date DATE,
  address TEXT,
  city TEXT,
  health_insurance TEXT,
  health_insurance_number TEXT,
  anamnesis JSONB NOT NULL DEFAULT '{}'::jsonb,
  medical_alerts TEXT[] NOT NULL DEFAULT '{}',
  general_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Turnos / Agenda
CREATE TABLE public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  doctor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  start_time TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  end_time TIMESTAMPTZ GENERATED ALWAYS AS (timezone('UTC', timezone('UTC', start_time) + make_interval(mins => duration_minutes))) STORED,
  status appointment_status NOT NULL DEFAULT 'pendiente',
  notes TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Odontograma (1 estado vigente por paciente, compartido)
CREATE TABLE public.odontograms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL UNIQUE REFERENCES public.patients(id) ON DELETE CASCADE,
  teeth_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Evoluciones Clínicas
CREATE TABLE public.clinical_evolutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  evolution_date DATE NOT NULL DEFAULT CURRENT_DATE,
  tooth_number TEXT,
  lesion_location TEXT,
  treatment TEXT NOT NULL,
  rx_notes TEXT,
  observations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Archivos Médicos / Radiografías (metadata de ImageKit)
CREATE TABLE public.patient_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  evolution_id UUID REFERENCES public.clinical_evolutions(id) ON DELETE SET NULL,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  imagekit_file_id TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cuenta Corriente del Paciente (Cargos y Pagos separados)
CREATE TABLE public.account_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  evolution_id UUID REFERENCES public.clinical_evolutions(id) ON DELETE SET NULL,
  registered_by UUID NOT NULL REFERENCES public.profiles(id),
  movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  type movement_type NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method payment_method,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_payment_method CHECK (
    (type = 'pago' AND payment_method IS NOT NULL) OR
    (type = 'cargo' AND payment_method IS NULL)
  )
);

-- ==========================================
-- 3. ÍNDICES DE RENDIMIENTO
-- ==========================================
CREATE INDEX idx_appointments_start_time ON public.appointments (start_time);
CREATE INDEX idx_appointments_doctor_id ON public.appointments (doctor_id);
CREATE INDEX idx_patients_search ON public.patients (last_name, first_name, dni);
CREATE INDEX idx_evolutions_patient ON public.clinical_evolutions (patient_id, evolution_date DESC);
CREATE INDEX idx_movements_patient ON public.account_movements (patient_id, movement_date DESC);

-- ==========================================
-- 4. VISTA DE SALDO POR PACIENTE
-- ==========================================
CREATE OR REPLACE VIEW public.patient_balances WITH (security_invoker = true) AS
SELECT
  patient_id,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE 0 END), 0) AS total_charges,
  COALESCE(SUM(CASE WHEN type = 'pago' THEN amount ELSE 0 END), 0) AS total_payments,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE -amount END), 0) AS balance
FROM public.account_movements
GROUP BY patient_id;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.odontograms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_evolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_movements ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY "profiles_select_all" ON public.profiles
  FOR SELECT TO authenticated USING (true);

-- 2. PATIENTS
CREATE POLICY "patients_all_authenticated" ON public.patients
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 3. APPOINTMENTS
CREATE POLICY "appointments_select_all" ON public.appointments
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "appointments_insert_rule" ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (
    (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid())
    OR public.get_my_role() = 'secretaria'
  );

CREATE POLICY "appointments_update_rule" ON public.appointments
  FOR UPDATE TO authenticated
  USING (
    (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid())
    OR public.get_my_role() = 'secretaria'
  )
  WITH CHECK (
    (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid())
    OR public.get_my_role() = 'secretaria'
  );

CREATE POLICY "appointments_delete_rule" ON public.appointments
  FOR DELETE TO authenticated
  USING (
    (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid())
    OR public.get_my_role() = 'secretaria'
  );

-- 4. ODONTOGRAMS
CREATE POLICY "odontograms_doctors_only" ON public.odontograms
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'odontologa')
  WITH CHECK (public.get_my_role() = 'odontologa');

-- 5. CLINICAL EVOLUTIONS
CREATE POLICY "evolutions_select_doctors" ON public.clinical_evolutions
  FOR SELECT TO authenticated
  USING (public.get_my_role() = 'odontologa');

CREATE POLICY "evolutions_insert_doctors" ON public.clinical_evolutions
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid());

CREATE POLICY "evolutions_update_own" ON public.clinical_evolutions
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid())
  WITH CHECK (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid());

CREATE POLICY "evolutions_delete_own" ON public.clinical_evolutions
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid());

-- 6. PATIENT FILES (RX)
CREATE POLICY "files_doctors_only" ON public.patient_files
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'odontologa')
  WITH CHECK (public.get_my_role() = 'odontologa');

-- 7. ACCOUNT MOVEMENTS
CREATE POLICY "movements_all_authenticated" ON public.account_movements
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
