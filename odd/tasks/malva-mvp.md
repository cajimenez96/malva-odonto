# Malva Odontología — MVP
Objective: deliver the MVP defined in Product.md / Architecture.md / DESIGN.md, following Planning.md (MAL-01..MAL-16).
Branch: feat/malva-mvp (remote: origin = https://github.com/cajimenez96/malva-odonto.git) · Delivery: ask-on-risk · Runner: npm scripts (build/lint; test runner defined in MAL-01).

## Specs
Each spec is the matching story in `Planning.md`, verbatim and authoritative (HU, "Criterios de aceptación", "Pruebas manuales"). Cross-references: `Product.md` (RF/RG), `Architecture.md` (stack, structure, SQL, RLS, JSONB contracts, RX flow), `DESIGN.md` (visual system "Malva").

- S1: Planning.md `MAL-01` — Inicialización del proyecto Next.js y estructura base
- S2: Planning.md `MAL-02` — Configuración de Supabase, esquema SQL y políticas RLS
- S3: Planning.md `MAL-03` — Configuración de ImageKit y endpoint `/api/health`
- S4: Planning.md `MAL-04` — Instalación de shadcn/ui y paleta de estilos Malva (palette source: DESIGN.md)
- S5: Planning.md `MAL-05` — Login, Middleware de protección de rutas y Layout principal
- S6: Planning.md `MAL-06` — Listado, buscador instantáneo y alta rápida de pacientes
- S7: Planning.md `MAL-07` — Ficha filiatoria completa y cabecera con alertas clínicas
- S8: Planning.md `MAL-08` — Cuestionario de Historia Clínica (Anamnesis) y generación de alertas
- S9: Planning.md `MAL-09` — Vista de Agenda (Diaria/Semanal) y filtro por profesional
- S10: Planning.md `MAL-10` — Creación de turnos con duración editable y alta rápida integrada
- S11: Planning.md `MAL-11` — Gestión de estados, reprogramación y bloqueo de edición cruzada
- S12: Planning.md `MAL-12` — Componente nativo `<Tooth/>` y `<Odontogram/>` interactivo
- S13: Planning.md `MAL-13` — Registro y listado cronológico de Evoluciones Clínicas
- S14: Planning.md `MAL-14` — Subida privada, compresión y visualización de RX (ImageKit)
- S15: Planning.md `MAL-15` — Cuenta corriente del paciente (Cargos, Pagos y Saldo)
- S16: Planning.md `MAL-16` — Deploy en Vercel, Cron de salud y pruebas end-to-end. Deploy is done manually by the user (L16); our scope is the health cron config + local E2E.
- S17: Per-doctor patient accounts. User: "No, cada doctora debe registrar sus propios pagos pendientes." + "la opcion es la A, una cuenta por doctora." Option A as offered: "cada cargo y cada pago pertenecen a una doctora. El paciente tiene un saldo separado con cada una y cada doctora solo puede cargar y cobrar en su propia cuenta."
- S18: Secretaria collects on behalf of a doctor. User: "la secretaria deberia poder registrar pagos, es decir, deberia poder cobrar en nombre de una doctora". Scope: pagos only (cargos stay doctor-only, S17 unchanged for doctors).

## Tasks
Route policy (user decision, L2): Opus orchestrates; development by Sonnet subagents; tests by Haiku subagents.

- [x] T1 · S1 · delegated (Sonnet writer, Haiku tests) · done (dev-server check pending on user machine, see L6) · commit: see L7
- [x] T1b · S1 (L8) · delegated · `dev:poll` script + Tailwind via @tailwindcss/postcss (turbopack loader removed) · done · Risk: item 5 (build config) · evidence: CSS proofs on dev:poll and next build
- [x] T2 · S2 · delegated · LOCAL Supabase (CLI 3.5 + Docker) · done (pending: user creates .env.local/.env.example, L10) · Risk: item 2 (RLS) · Haiku verifier PASS
- [x] T3 · S3 · delegated · done (health verified 200/500 vs local DB; ImageKit lazy client @imagekit/nodejs 7.15, real creds pending) · Risk: item 5 (deps)
- [x] T4 · S4 · delegated · done (shadcn radix-vega + Malva tokens + /ui-preview; Haiku browser test PASS; follow-up: TabsList clipped at 375px → fix in T7) · Risk: item 5 (deps)
- [x] T5 · S5 · delegated · done (src/proxy.ts per Next 16; Haiku verifier PASS 6/6) · Risk: item 2 (auth, route guard)
- [x] T6 · S6 · delegated · done (sets data-layer convention, see L12; Haiku PASS 6/6)
- [x] T7 · S7 · delegated · done (Haiku PASS 7/7; TabsList mobile fix in components/ui/tabs.tsx)
- [x] T8 · S8 · delegated · done (alerts derived server-side by deriveMedicalAlerts; Haiku PASS 8/8)
- [x] T9 · S9 · delegated · done (custom date-fns grid; Haiku FAIL on status chip in short overlapping blocks → parent fix: StatusDot + 08:00 label; recheck PASS 5/5)
- [x] T10 · S10 · delegated · done (Haiku PASS 5/5 incl. forged doctor_id replay rejected) · Risk: item 2 (server-side ownership)
- [x] T11 · S11 · delegated · done (UI read-only + server 0-rows detection + RLS; writer and Haiku forged-request tests PASS; Haiku 8/8) · Risk: item 2 (RLS/permissions)
- [x] T12 · S12 · delegated · done (parent fix: tool no longer resets on same-patient refetch; Haiku PASS 6/6)
- [x] T13 · S13 · delegated · done (atomic RPC create_evolution_with_charge, SECURITY INVOKER; parent revoked anon EXECUTE; Haiku PASS 9/9) · Risk: item 2 (RLS ownership)
- [x] T14 · S14 · delegated · done: security verified (401/403/RLS, server-side re-verification) + real ImageKit e2e (compression 3.3 MB→0.8 MB at 1600px, private 403 unsigned/tampered, signed 15 min, PDF viewer, delete). Parent fix: ik-attachment appended after signing (signed param gave 403). · Risk: item 2 (private files, signed URLs)
- [x] T15 · S15 · delegated · done (Debe/Haber columns; parent fixes: evolutions invalidate billing, BalanceBadge shows "A favor $X"; Haiku PASS 6/6)
- [ ] T16 · S16 · user deploys manually; health cron config + local E2E (done locally: happy 8/8, offline fix 15eca09)
- [x] T17 · S17 · delegated (user-mandated Sonnet writer) · done: doctor_id per movement, insert-own-account RLS, no client UPDATE/DELETE, per-doctor balances; Haiku verifier S15+S17 PASS 8/8 incl. Server Action forgery · Risk: item 2 (RLS write policies on account_movements)
- [x] T18 · S18 · delegated (user-mandated Sonnet writer) · done: single INSERT policy by role (secretaria: pago only, registered_by = self, doctor_id must be an odontologa); seed sec@malva.local; Haiku verifier S15+S17+S18 PASS 7/7 incl. Server Action forgery · Risk: item 2 (RLS insert policy on account_movements)

## Log
- L1 (2026-12-04, user): "Hola claudio, como estas? vamos a trabajar en este nuevo proyecto, es un sistema sencillo para gestion de turnos de una clinica dental que hoy cuenta con solo 2 doctoras que son hermanas y trabajan juntos. La idea es que leamos la documentacion. Aqui tenemos una documentacion para el producto, para la arquitectura, para el diseño y para la planificacion del desarrollo. Necesito que la sigamos para poder entregar el producto final"
- L2 (2026-12-04, user): "Vamos a utilizar a Opus como orquestador, se encargara de leer las tareas, analizar la forma de trabajar y va a crear subagentes con sonnet para que realice el desarrollo. Ademas, puedes usar a haiku para las pruebas"
- L3 (2026-12-04, user): "reemplazaremos el nombre en el archivo design.md, cambiaremos HealHub por Malva. Ademas ya cambiamos al modelo opus. Tambien voy a brindarte el repositorio https://github.com/cajimenez96/malva-odonto.git"
- L4: DESIGN.md renamed HealHub → Malva (title + overview). Palette kept as-is (teal primary); this resolves the MAL-04 "salvia/malva" wording in favor of DESIGN.md.
- L5: `git init` (main), remote origin added (no fetch/push), working branch `feat/malva-mvp`. Push/PR remain user decisions.
- L6 (T1 evidence): Next.js 16.5.0 + React 19.3.1, Tailwind 4.3.3 (@tailwindcss/turbopack). typecheck = `next typegen && tsc --noEmit` (Next 16 LayoutProps needs typegen). Haiku tests: criteria PASS, build PASS (no warnings), wrong-path TS error blocks build PASS, lint PASS, format:check PASS. `npm run dev` FAIL in this agent environment: Turbopack "unable to start FSEvent stream"; webpack watcher "EMFILE: too many open files, watch" (launchctl maxfiles soft 256). Reproduced outside sandbox. App itself verified: `next start` → HTTP 200 with "Malva Odontología" and lang="es"; `WATCHPACK_POLLING=true next dev --webpack` → HTTP 200, no errors. Pending: user runs `npm run dev` in own terminal.
- L7: T1 committed on feat/malva-mvp.
- L8 (2026-12-04, user): "el error que tienes es algo de mi pc, necesito reiniciar sin embargo no puedo hacerlo ya que perdere esta sesion. Por lo que necesito que sigas trabajando con el comando WATCHPACK_POLLING=true npx next dev --webpack. No tengo un proyecto en supabase de momento, por lo que trabajaremos localmente. Crea una base de datos local que emule supabase o neon"
- L9: Decision: local Supabase via Supabase CLI (npm devDependency) + Docker Desktop (29.5.2), excluding unused services (disk: ~12 GiB free). Tailwind is wired only for Turbopack (next.config turbopack rule) → T1b makes it work under webpack for `dev:poll`.
- L10 (T1b+T2 evidence): T1b commit 74a673c. T2: supabase/config.jsonc (signup off; studio, storage, realtime, edge, analytics, smtp disabled); db:start excludes unused containers (only postgres, gotrue, kong, postgrest; +1.4 GB images). Migration 20261204000000_initial_schema.sql = Architecture §3-4 with deviations: get_my_role SET search_path = public; appointments.end_time expression rewritten (original fails on PG17 "generation expression is not immutable") as timezone(UTC, timezone(UTC, start_time) + make_interval(mins => duration_minutes)). Seed: dra.a@malva.local / dra.b@malva.local (pw malva-dev-1234, dev only). Haiku verifier: tables+RLS on 7 tables, happy path 2 profiles, anon empty + signup_disabled, cross-doctor appointment insert/update/delete blocked, CHECKs on account_movements — all PASS. .env.local/.env.example blocked by permission deny rule for agents; user must create them (command given).
- L11: T3 f049e10, T4 48c4dc5 (shadcn CLI moved to devDependencies; .playwright-mcp/ gitignored). T5: route guard lives in src/proxy.ts (Next 16 renamed middleware → proxy; Architecture.md says middleware.ts). NOTE for T14: proxy matcher skips paths ending in image extensions (also under /api/), so /api/files/* handlers MUST verify session + role themselves.
- L12 (data-layer convention from T6, reuse in all features): `src/features/<domain>/schemas.ts` (Zod + types; FormValues raw vs Input parsed), `actions.ts` ("use server", Zod re-validation, RLS server client, returns `ActionResult<T>` from src/lib/action-result.ts via success()/failure(), friendly Spanish errors, 23505→field error), `queries.ts` (TanStack keys factory + useX/useCreateX hooks, invalidate on success), `components/`. Reusable `QuickPatientForm({ onCreated, onCancel })` for T10. Formatting helpers `formatARS`, `formatFullName` in src/features/patients/format.ts. Search is accent-sensitive (no unaccent) — possible polish.
- L13 (T7): parent replaced writer workaround (generateStaticParams with nil uuid) by wrapping NavLinks/MobileNav in Suspense; parent fixed runtime "Date.now() while prerendering" errors from supabase auth client by `await connection()` in src/lib/supabase/server.ts createClient (reproduced 2 errors without, 0 with). Search "Gómez" showing Ruiz = placeholderData keeps previous results during ~2s fetch (PostgREST filter verified correct) → UX polish: show loading state while refetching. Polish: when page loads on a non-first tab, tab list scroll hides first tab (acceptable).
- L14 (2026-12-05, user): "No, cada doctora debe registrar sus propios pagos pendientes."
- L15 (2026-12-05, user): "tu consulta sobre las cuentas corrientes de cada paciente, la opcion es la A, una cuenta por doctora." Then: "perfecto, usamos supabase entonces." (Neon rejected: auth + RLS auth.uid() + supabase-js rewrite.)
- L16 (2026-12-05, user): "Luego hare el despliegue de forma manual, no necesito ayuda en eso." .env.local holds DATABASE_URL + IMAGEKIT_*; NEXT_PUBLIC_SUPABASE_* missing → MAL-14 real e2e blocked until added.
- L17 (2026-12-05, user): "de acuerdo a tu consulta, la secretaria deberia poder registrar pagos, es decir, deberia poder cobrar en nombre de una doctora"
