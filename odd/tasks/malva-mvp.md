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
- S16: Planning.md `MAL-16` — Deploy en Vercel, Cron de salud y pruebas end-to-end

## Tasks
Route policy (user decision, L2): Opus orchestrates; development by Sonnet subagents; tests by Haiku subagents.

- [x] T1 · S1 · delegated (Sonnet writer, Haiku tests) · done (dev-server check pending on user machine, see L6) · commit: see L7
- [ ] T2 · S2 · delegated · needs Supabase project + credentials from user
- [ ] T3 · S3 · delegated · needs ImageKit credentials from user
- [ ] T4 · S4 · delegated
- [ ] T5 · S5 · delegated
- [ ] T6 · S6 · delegated
- [ ] T7 · S7 · delegated
- [ ] T8 · S8 · delegated
- [ ] T9 · S9 · delegated
- [ ] T10 · S10 · delegated
- [ ] T11 · S11 · delegated · Risk: item 2 (RLS/permissions)
- [ ] T12 · S12 · delegated
- [ ] T13 · S13 · delegated · Risk: item 2 (RLS ownership)
- [ ] T14 · S14 · delegated · Risk: item 2 (private files, signed URLs)
- [ ] T15 · S15 · delegated
- [ ] T16 · S16 · delegated · Risk: item 5 (deploy) · needs Vercel access from user

## Log
- L1 (2026-12-04, user): "Hola claudio, como estas? vamos a trabajar en este nuevo proyecto, es un sistema sencillo para gestion de turnos de una clinica dental que hoy cuenta con solo 2 doctoras que son hermanas y trabajan juntos. La idea es que leamos la documentacion. Aqui tenemos una documentacion para el producto, para la arquitectura, para el diseño y para la planificacion del desarrollo. Necesito que la sigamos para poder entregar el producto final"
- L2 (2026-12-04, user): "Vamos a utilizar a Opus como orquestador, se encargara de leer las tareas, analizar la forma de trabajar y va a crear subagentes con sonnet para que realice el desarrollo. Ademas, puedes usar a haiku para las pruebas"
- L3 (2026-12-04, user): "reemplazaremos el nombre en el archivo design.md, cambiaremos HealHub por Malva. Ademas ya cambiamos al modelo opus. Tambien voy a brindarte el repositorio https://github.com/cajimenez96/malva-odonto.git"
- L4: DESIGN.md renamed HealHub → Malva (title + overview). Palette kept as-is (teal primary); this resolves the MAL-04 "salvia/malva" wording in favor of DESIGN.md.
- L5: `git init` (main), remote origin added (no fetch/push), working branch `feat/malva-mvp`. Push/PR remain user decisions.
- L6 (T1 evidence): Next.js 16.5.0 + React 19.3.1, Tailwind 4.3.3 (@tailwindcss/turbopack). typecheck = `next typegen && tsc --noEmit` (Next 16 LayoutProps needs typegen). Haiku tests: criteria PASS, build PASS (no warnings), wrong-path TS error blocks build PASS, lint PASS, format:check PASS. `npm run dev` FAIL in this agent environment: Turbopack "unable to start FSEvent stream"; webpack watcher "EMFILE: too many open files, watch" (launchctl maxfiles soft 256). Reproduced outside sandbox. App itself verified: `next start` → HTTP 200 with "Malva Odontología" and lang="es"; `WATCHPACK_POLLING=true next dev --webpack` → HTTP 200, no errors. Pending: user runs `npm run dev` in own terminal.
- L7: T1 committed on feat/malva-mvp.
- Next: T2 (MAL-02) needs Supabase project URL + anon key + service role key (or DB access) from user.
