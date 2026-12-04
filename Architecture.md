# Documento de Arquitectura Técnica — Malva Odontología

## 1. Arquitectura General y Stack Tecnológico

El sistema sigue una arquitectura **Serverless Full-Stack** sobre Next.js (App Router), delegando la autenticación y persistencia relacional a **Supabase (PostgreSQL)** y el almacenamiento de estudios médicos (RX) a **ImageKit** con acceso privado mediante URLs firmadas.

```mermaid
flowchart LR
    subgraph Cliente ["Navegador (Desktop / Mobile)"]
        UI[Next.js + Tailwind + shadcn/ui]
        TQ[TanStack Query<br/>Server State & Cache]
        ZU[Zustand<br/>UI State & Odontograma]
    end

    subgraph Serverless ["Vercel / Next.js Server"]
        MW[Middleware Auth]
        SA[Server Actions / Route Handlers]
        VAL[Validación Zod]
        HLT[GET /api/health]
    end

    subgraph Servicios ["Servicios Gestionados"]
        SB_AUTH[Supabase Auth]
        SB_DB[(Supabase PostgreSQL<br/>+ RLS)]
        IK[ImageKit<br/>Bucket Privado RX]
    end

    UI --> TQ & ZU
    TQ --> MW --> SA --> VAL
    VAL --> SB_AUTH & SB_DB
    SA -- Firma URLs / Upload Auth --> IK
    HLT -- SELECT 1 (Cron) --> SB_DB
```

| Capa | Tecnología | Rol en la arquitectura |
| :--- | :--- | :--- |
| **Framework** | Next.js (`@latest`, App Router) + TypeScript | Renderizado híbrido, Server Actions, Route Handlers y Middleware de sesión. |
| **UI & Estilos** | Tailwind CSS + shadcn/ui (Radix UI) + Lucide | Componentes accesibles, diseño limpio para consultorio y alta velocidad de desarrollo. |
| **Estado de Servidor** | TanStack Query (`@tanstack/react-query`) | Caché de agenda, pacientes y cuenta corriente; invalidación optimista al crear turnos/pagos. |
| **Estado de Cliente** | Zustand | Estado efímero de UI: herramienta activa del odontograma, filtros de agenda y modales globales. |
| **Formularios y Validación** | React Hook Form + Zod | Validación tipada compartida entre cliente y servidor (Server Actions). |
| **Base de Datos y Auth** | Supabase (PostgreSQL + Auth + RLS) | Persistencia relacional, sesiones JWT en cookies (`@supabase/ssr`) y seguridad por fila. |
| **Storage de RX** | ImageKit (Plan Free 20 GB) | Almacenamiento privado de imágenes/PDFs con compresión automática y URLs firmadas temporales. |
| **Agenda / Calendario** | `react-big-calendar` o FullCalendar (o grilla custom con `date-fns`) | Vista diaria/semanal con bloques de 30 min editables y filtro por profesional. |
| **Deploy y Cron** | Vercel + Cron externo (`cron-job.org` o Vercel Cron) | Hosting serverless + ping periódico a `/api/health` para evitar pausa de Supabase. |

---

## 2. Estructura del Proyecto

Se adopta una organización **por dominio (feature-based)** para mantener acoplados los componentes, hooks, esquemas Zod y acciones de cada módulo.

```text
src/
├── app/
│   ├── (auth)/
│   │   └── login/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx              # Sidebar, header, perfil activo
│   │   ├── agenda/page.tsx         # Vista diaria/semanal de turnos
│   │   ├── pacientes/
│   │   │   ├── page.tsx            # Buscador y listado de pacientes
│   │   │   └── [id]/page.tsx       # Tabs: Ficha/Anamnesis | Odontograma | Evoluciones/RX | Cta. Cte.
│   ├── api/
│   │   ├── health/route.ts         # Endpoint anti-pausa DB
│   │   └── files/
│   │       ├── auth/route.ts       # Genera token de subida autenticada a ImageKit
│   │       └── signed-url/route.ts # Genera URL firmada temporal para ver RX
│   └── layout.tsx                  # Providers (QueryClient, Theme, Toaster)
├── features/
│   ├── auth/
│   ├── agenda/                     # Calendario, modal de turno, hooks react-query
│   ├── patients/                   # Alta rápida, ficha filiatoria, formulario anamnesis + alertas
│   ├── odontogram/                 # <Tooth/> SVG nativo, <Odontogram/>, store Zustand
│   ├── evolutions/                 # Historial clínico, uploader RX (compresión cliente)
│   └── billing/                    # Cuenta corriente (cargos, pagos, cálculo de saldo)
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Browser client (@supabase/ssr)
│   │   ├── server.ts               # Server client con cookies
│   │   └── middleware.ts           # Refresh de sesión
│   ├── imagekit.ts                 # SDK servidor para firmar URLs
│   └── utils.ts
├── components/ui/                  # Componentes base de shadcn/ui
└── types/
    └── database.types.ts           # Tipos generados automáticamente desde Supabase CLI
```

---

## 3. Esquema de Base de Datos (PostgreSQL / Supabase)

El modelo relacional separa estrictamente la **evolución clínica** de los **movimientos financieros**, y utiliza `JSONB` para la anamnesis y el odontograma para evitar decenas de columnas booleanas rígidas.

```sql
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
  end_time TIMESTAMPTZ GENERATED ALWAYS AS (start_time + (duration_minutes * INTERVAL '1 minute')) STORED,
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
```

---

## 4. Políticas de Seguridad (RLS — Row Level Security)

Todas las tablas operan con RLS habilitado. Se crea una función auxiliar para leer el rol del usuario autenticado sin recursión.

```sql
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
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
```

---

## 5. Contratos de Datos JSONB (TypeScript)

### A. Odontograma (`odontograms.teeth_data`)
Desacoplado de la vista. Permite pintar cualquiera de las 5 caras geométricas o marcar un estado sobre la pieza completa.

```typescript
export type FaceCondition = 'caries' | 'restauracion' | 'sellador' | null;

export type ToothWholeStatus =
  | 'sano'
  | 'extraccion_indicada'
  | 'ausente'
  | 'conducto'
  | 'corona'
  | 'implante';

export interface ToothState {
  status: ToothWholeStatus;
  faces: {
    top: FaceCondition;
    bottom: FaceCondition;
    left: FaceCondition;
    right: FaceCondition;
    center: FaceCondition;
  };
  notes?: string;
}

// Clave = número FDI ("18" a "48" y temporarios "55" a "85")
export type OdontogramData = Record<string, ToothState>;
```

### B. Historia Clínica / Anamnesis (`patients.anamnesis`)
```typescript
export interface AnamnesisData {
  underMedicalCare?: boolean;
  seriousIllnessOrSurgery?: string;
  takingMedication?: boolean;
  medicationDetails?: string;
  takesAspirinFrequently?: boolean;
  isPregnant?: boolean;
  previousTreatmentProblems?: boolean;
  smokes?: boolean;
  conditions: {
    fiebreReumatica?: boolean;
    afeccionesCardiacas?: boolean;
    presionArterialAlta?: boolean;
    infeccionesReiteradas?: boolean;
    alergias?: boolean;
    asma?: boolean;
    diabetes?: boolean;
    sida?: boolean;
    hepatitis?: boolean;
    artritis?: boolean;
    ulcera?: boolean;
    problemasRenales?: boolean;
    tuberculosis?: boolean;
    enfVenereas?: boolean;
    hemofilia?: boolean;
    tumores?: boolean;
    epilepsia?: boolean;
    sinusitis?: boolean;
    hemorragia?: boolean;
    otras?: string;
  };
}
```

---

## 6. Seguridad, Manejo de Archivos (RX) y Disponibilidad

### Flujo seguro de subida y lectura de RX (ImageKit)
1. **Validación y compresión en cliente:** Antes de subir, si el archivo es imagen (`image/*`), se comprime en el navegador (ej. `browser-image-compression`, máx. 1600px y calidad 0.8). Límite duro de **5 MB** para imágenes y PDFs.
2. **Subida directa autenticada:** El cliente pide firma a `GET /api/files/auth` (verificando sesión Supabase + rol `odontologa`). Luego sube el archivo directo a ImageKit con `isPrivateFile: true` en la carpeta `/malva/patients/{patient_id}/`.
3. **Lectura con URL firmada:** Al abrir una RX, el cliente solicita `GET /api/files/signed-url?fileId=...`. El servidor valida sesión y rol `odontologa`, y devuelve una URL de ImageKit con expiración de **15 minutos**.
4. **Eliminación sincronizada:** Al borrar una RX, un Server Action elimina primero el archivo vía API de ImageKit (`imagekit_file_id`) y luego el registro en `patient_files`.

### Seguridad general
* **Protección de rutas:** `middleware.ts` intercepta todas las rutas bajo `/(dashboard)/*` y `/api/*` (excepto `/api/health`) y redirige a `/login` si no hay sesión válida de Supabase.
* **Validación en servidor:** Ningún Server Action confía en el `doctor_id` enviado desde el cliente; siempre se toma `auth.uid()` desde la sesión del servidor.
* **Alta de usuarios:** El registro público (`/signup`) estará **deshabilitado** en Supabase Auth. Las cuentas de las 2 doctoras (y futura secretaria) se crean manualmente desde el panel de Supabase o vía seed script.

### Endpoint de salud (`/api/health`)
* Expone `GET /api/health` que ejecuta una consulta mínima a PostgreSQL.
* Retorna `200 OK` con `{ status: "ok", timestamp }` o `500` si falla la DB.
* Se configura un cron gratuito cada 3 días para garantizar que el plan gratuito de Supabase no entre en pausa por inactividad.