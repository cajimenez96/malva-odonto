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
        MW[Route Guard<br/>src/proxy.ts]
        SA[Server Actions / Route Handlers]
        VAL[Validación Zod]
        HLT[GET /api/health]
    end

    subgraph Servicios ["Servicios Gestionados"]
        SB_AUTH[Supabase Auth]
        SB_DB[(Supabase PostgreSQL<br/>+ RLS)]
        IK[ImageKit<br/>RX privadas + avatares públicos]
    end

    UI --> TQ & ZU
    TQ --> MW --> SA --> VAL
    VAL --> SB_AUTH & SB_DB
    SA -- Firma URLs / Upload Auth --> IK
    SA -- Admin API (service role,<br/>solo servidor) --> SB_AUTH
    HLT -- SELECT 1 (Cron) --> SB_DB
```

| Capa | Tecnología | Rol en la arquitectura |
| :--- | :--- | :--- |
| **Framework** | Next.js (`@latest`, App Router) + TypeScript | Renderizado híbrido, Server Actions, Route Handlers y Route Guard de sesión (`src/proxy.ts`, convención de Next.js 16 que reemplaza a `middleware.ts`). |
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
├── proxy.ts                        # Route guard de sesión (Next.js 16)
├── app/
│   ├── (auth)/
│   │   └── login/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx              # Sidebar, header, perfil activo
│   │   ├── agenda/page.tsx         # Vista diaria/semanal de turnos
│   │   ├── pacientes/
│   │   │   ├── page.tsx            # Buscador y listado de pacientes
│   │   │   └── [id]/page.tsx       # Tabs: Ficha/Anamnesis | Odontograma | Evoluciones/RX | Cta. Cte.
│   │   ├── perfil/page.tsx         # Perfil propio: datos, foto y horario semanal
│   │   └── usuarios/page.tsx       # Gestión de usuarios (solo administrador)
│   ├── api/
│   │   ├── health/route.ts         # Endpoint anti-pausa DB
│   │   └── files/
│   │       ├── auth/route.ts       # Genera token de subida autenticada a ImageKit
│   │       └── signed-url/route.ts # Genera URL firmada temporal para ver RX
│   └── layout.tsx                  # Providers (QueryClient, Theme, Toaster)
├── features/
│   ├── auth/
│   ├── users/                      # Alta/edición de usuarios (admin) y perfil propio
│   ├── agenda/                     # Calendario, modal de turno, hooks react-query
│   ├── patients/                   # Alta rápida, ficha filiatoria, formulario anamnesis + alertas
│   ├── odontogram/                 # <Tooth/> SVG nativo, <Odontogram/>, store Zustand
│   ├── evolutions/                 # Historial clínico, uploader RX (compresión cliente)
│   └── billing/                    # Cuenta corriente (cargos, pagos, cálculo de saldo)
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Browser client (@supabase/ssr)
│   │   ├── server.ts               # Server client con cookies
│   │   └── middleware.ts           # Refresh de sesión (usado por src/proxy.ts)
│   ├── imagekit.ts                 # SDK servidor para firmar URLs
│   ├── supabase/admin.ts           # Cliente service-role (import "server-only")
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
CREATE TYPE user_role AS ENUM ('odontologa', 'secretaria', 'administrador');
-- Migración v2: ALTER TYPE user_role ADD VALUE 'administrador';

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
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  -- Se conserva full_name para no romper las lecturas existentes (agenda, listados).
  full_name TEXT GENERATED ALWAYS AS (btrim(first_name || ' ' || last_name)) STORED,
  phone TEXT,
  avatar_url TEXT,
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
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL, -- v2: turno que originó la evolución
  evolution_date DATE NOT NULL DEFAULT CURRENT_DATE,
  tooth_number TEXT,
  lesion_location TEXT,
  treatment TEXT NOT NULL,
  rx_notes TEXT,
  observations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- v2: una evolución por turno como máximo (los NULL no colisionan)
CREATE UNIQUE INDEX uq_evolutions_appointment
  ON public.clinical_evolutions (appointment_id) WHERE appointment_id IS NOT NULL;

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
  doctor_id UUID NOT NULL REFERENCES public.profiles(id), -- cuenta de la doctora (migración per_doctor_accounts)
  registered_by UUID NOT NULL REFERENCES public.profiles(id),
  movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  type movement_type NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method payment_method,
  description TEXT NOT NULL,
  notes TEXT, -- v2: descripción opcional del cargo (qué se hizo)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_payment_method CHECK (
    (type = 'pago' AND payment_method IS NOT NULL) OR
    (type = 'cargo' AND payment_method IS NULL)
  )
);

-- Horario de atención semanal por usuario (v2). Varias franjas por día permitidas.
CREATE TABLE public.working_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 = domingo ... 6 = sábado
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  CONSTRAINT chk_working_hours_range CHECK (start_time < end_time),
  CONSTRAINT uq_working_hours UNIQUE (profile_id, weekday, start_time)
);

-- ==========================================
-- 3. ÍNDICES DE RENDIMIENTO
-- ==========================================
CREATE INDEX idx_appointments_start_time ON public.appointments (start_time);
CREATE INDEX idx_appointments_doctor_id ON public.appointments (doctor_id);
CREATE INDEX idx_patients_search ON public.patients (last_name, first_name, dni);
CREATE INDEX idx_evolutions_patient ON public.clinical_evolutions (patient_id, evolution_date DESC);
CREATE INDEX idx_movements_patient ON public.account_movements (patient_id, movement_date DESC);
CREATE INDEX idx_movements_patient_doctor ON public.account_movements (patient_id, doctor_id);
CREATE INDEX idx_working_hours_profile ON public.working_hours (profile_id, weekday);

-- ==========================================
-- 4. VISTA DE SALDO POR PACIENTE Y DOCTORA
-- ==========================================
CREATE VIEW public.patient_balances WITH (security_invoker = true) AS
SELECT
  patient_id,
  doctor_id,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE 0 END), 0) AS total_charges,
  COALESCE(SUM(CASE WHEN type = 'pago' THEN amount ELSE 0 END), 0) AS total_payments,
  COALESCE(SUM(CASE WHEN type = 'cargo' THEN amount ELSE -amount END), 0) AS balance
FROM public.account_movements
GROUP BY patient_id, doctor_id;
```

**Decisión de diseño — `full_name`:** se mantiene como **columna generada** (`first_name || ' ' || last_name`) en lugar de mantenerla desde la acción de perfil. Es factible porque la expresión es inmutable, evita que `full_name` quede desincronizado y no rompe las lecturas existentes (solo lectura). La migración completa `first_name`/`last_name` a partir del `full_name` actual (primer token = nombre, resto = apellido), elimina la columna y la recrea como generada; las escrituras (alta de usuario, perfil) pasan a usar `first_name` y `last_name`.

**Evolución desde un turno (v2):** la RPC `create_evolution_with_charge` recibe `p_appointment_id` (y la descripción del cargo como `notes`) para crear evolución y cargo en una única transacción vinculada al turno.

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
ALTER TABLE public.working_hours ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY "profiles_select_all" ON public.profiles
  FOR SELECT TO authenticated USING (true);   -- incluye al administrador (lee todos)

-- v2: cada usuario edita su propia fila; el administrador edita todas.
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'administrador')
  WITH CHECK (public.get_my_role() = 'administrador');

-- v2: quien no es administrador no puede cambiar role ni is_active (ni siquiera en su fila).
-- Se usa un trigger y no privilegios por columna, porque los GRANT por columna aplican al
-- rol de base de datos `authenticated` (el mismo para todos) y no distinguen administrador.
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- auth.uid() NULL = service role / migraciones: sin restricción.
  IF auth.uid() IS NOT NULL
     AND public.get_my_role() <> 'administrador'
     AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    RAISE EXCEPTION 'Solo un administrador puede cambiar el rol o el estado de un usuario';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_guard_privileged
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privileged_columns();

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

-- 7. ACCOUNT MOVEMENTS (reemplaza a "movements_all_authenticated")
CREATE POLICY "movements_select_authenticated" ON public.account_movements
  FOR SELECT TO authenticated USING (true);

-- Odontóloga: cargos y pagos solo en su cuenta. Secretaria: solo pagos, a nombre de
-- cualquier odontóloga. No hay políticas de UPDATE/DELETE: los movimientos son inmutables.
CREATE POLICY "movements_insert_by_role" ON public.account_movements
  FOR INSERT TO authenticated
  WITH CHECK (
    registered_by = auth.uid()
    AND (
      (public.get_my_role() = 'odontologa' AND doctor_id = auth.uid())
      OR (
        public.get_my_role() = 'secretaria'
        AND type = 'pago'
        AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = doctor_id AND p.role = 'odontologa')
      )
    )
  );

-- 8. WORKING HOURS (v2)
CREATE POLICY "working_hours_select_authenticated" ON public.working_hours
  FOR SELECT TO authenticated USING (true);   -- la agenda sombrea el horario de todas

CREATE POLICY "working_hours_write_own" ON public.working_hours
  FOR ALL TO authenticated
  USING (profile_id = auth.uid()) WITH CHECK (profile_id = auth.uid());
```

### El Administrador no accede a datos clínicos (v2)

El rol `administrador` **no tiene acceso** a `patients`, `appointments`, `odontograms`, `clinical_evolutions`, `patient_files`, `account_movements` ni a la vista `patient_balances`. Es una decisión de diseño para proteger la privacidad de los pacientes. Las políticas que hoy usan `USING (true)` para `authenticated` (`patients_all_authenticated`, `appointments_select_all`, `movements_select_authenticated`) deben restringirse en la migración v2 a `public.get_my_role() IN ('odontologa', 'secretaria')`; las demás tablas ya filtran por rol `odontologa` o `secretaria` y excluyen al administrador por defecto. `profiles` y `working_hours` quedan legibles porque no contienen datos clínicos.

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
* **Protección de rutas:** el route guard `src/proxy.ts` (Next.js 16; reemplaza a `middleware.ts`) intercepta todas las rutas bajo `/(dashboard)/*` y `/api/*` (excepto `/api/health`) y redirige a `/login` si no hay sesión válida de Supabase.
* **Validación en servidor:** Ningún Server Action confía en el `doctor_id` enviado desde el cliente; siempre se toma `auth.uid()` desde la sesión del servidor.
* **Alta de usuarios (v2):** El registro público (`/signup`) permanece **deshabilitado** en Supabase Auth. Solo el rol `administrador` crea usuarios, mediante un Server Action que usa la **Admin API de Supabase** (`auth.admin.createUser`) con `SUPABASE_SERVICE_ROLE_KEY`:
  * La clave vive únicamente en un módulo de servidor (`src/lib/supabase/admin.ts`) que empieza con `import "server-only"`; **nunca** se expone con prefijo `NEXT_PUBLIC` ni se importa desde código cliente.
  * Antes de usarla, el Server Action verifica con la sesión del llamador (cliente normal, no el de service role) que su `profiles.role` sea `administrador` y que `is_active` sea verdadero; si no, responde con error de permisos sin tocar la Admin API.
  * El alta crea el usuario en `auth.users` y su fila en `profiles` (rol `odontologa` o `secretaria`); si la segunda falla, se elimina el usuario recién creado para no dejar cuentas huérfanas.
  * Las cuentas de usuarios existentes se migran sin cambios; el primer administrador se crea manualmente (panel de Supabase o seed script).

### Fotos de perfil (avatares) en ImageKit
* Se suben a ImageKit en la carpeta **pública** `/malva/avatars/{profile_id}/`; la URL resultante se guarda en `profiles.avatar_url`. Reutilizan la firma de subida de `GET /api/files/auth`, ampliada para aceptar el contexto "avatar" a cualquier usuario autenticado y solo dentro de su propia carpeta.
* Validación: solo imágenes, máximo **2 MB**, comprimidas en el cliente antes de subir.
* **Los avatares no son datos clínicos**, por lo que **no** son privados ni usan URLs firmadas (a diferencia de las RX, que siguen siendo privadas con URLs firmadas de 15 minutos). Se necesitan visibles en menú y agenda sin pedir una firma por cada render.

### Endpoint de salud (`/api/health`)
* Expone `GET /api/health` que ejecuta una consulta mínima a PostgreSQL.
* Retorna `200 OK` con `{ status: "ok", timestamp }` o `500` si falla la DB.
* Se configura un cron gratuito cada 3 días para garantizar que el plan gratuito de Supabase no entre en pausa por inactividad.