Objective: role-based home panel at /inicio for odontóloga and secretaria (no panel for administrador).
Branch: feat/dashboard (from main 7439fbe) · Delivery: ask-on-risk · Checks: typecheck, lint, format:check, build + Haiku Playwright/psql tests (no unit test runner).

## Specs
- S1 (scope): User: "Me gustaria ahora que trabajemos en una mejora, especificamente un dashboard o panel para odontologa, admin y secretaria. Me gustaria definir que es lo que podriamos mostrar, que deberiamos renderizar, informacion de utilidad, principalmente como odontologa". After the proposal, user: "Teniendo en cuenta lo que me dices, no haria un dashboard para administrador ya que solo puede crear usuarios." → administrador keeps landing on /usuarios, no panel. Proposal accepted ("Si, podemos avanzar") in this order: doctor "Mi día" + "Turnos sin cerrar" first with /inicio as landing; then "Mi caja" + "Mi mes"; then secretaria panel.
- S2 (MAL-22, RF-28/29): see Planning.md `MAL-22`. /inicio, first nav item "Inicio", landing for odontologa (login and /). Mi día: next appointment highlighted + today's own appointments (time, patient, status), cancelled excluded; marking Atendido opens "Registrar atención" (MAL-21 flow). Turnos sin cerrar: own appointments from previous days still Pendiente/Confirmado, oldest first, with close actions (Atendido, Ausente, Cancelado). Clear empty states.
- S3 (MAL-23, RF-30): see Planning.md `MAL-23`. Mi caja (own-account payments today/week/month by method; total debt of her patients; top 5 debtors linked). Mi mes (attended count, absence % = ausente/(atendido+ausente), new patients = first appointment with her this month, occupancy = booked non-cancelled minutes / working-hours minutes this month; "Sin horario cargado" when no hours).
- S4 (MAL-24, RF-31): see Planning.md `MAL-24`. /inicio landing for secretaria too: today's appointments of all doctors grouped by doctor; tomorrow's Pendiente with patient phone; payments she registered today (total + detail); patients with debt (balance per doctor).

## Tasks
- [x] T0 · S1–S4 · inline · docs: Product Módulo 7 RF-28..31, Planning Épica 7 MAL-22..24
- [x] T1 · S1, S2 · delegated (user-mandated Sonnet writer + Haiku test) · done: /inicio doctor panel (Mi día, Turnos sin cerrar reusing updateAppointment + AttendedDialog), odontologa landing, Inicio nav; Haiku 9/9 PASS · Risk: item 3 (post-login landing)
- [x] T2 · S3 · delegated (parallel unit) · done: Mi caja (payments by movement_date, efectivo/transferencia, debt + top 5) and Mi mes (attended, absence %, new patients, occupancy); Haiku PASS
- [x] T3 · S4 · delegated (parallel unit) · done: secretaria /inicio landing, today by doctor, tomorrow pendiente + confirm, payments she registered today, debtors; Haiku 11/11 PASS; parent stripped spaces from tel: links · Risk: item 3 (landing)

## Log
- L1 (2026-12-06, user): "Me gustaria ahora que trabajemos en una mejora, especificamente un dashboard o panel para odontologa, admin y secretaria. Me gustaria definir que es lo que podriamos mostrar, que deberiamos renderizar, informacion de utilidad, principalmente como odontologa"
- L2 (2026-12-06, user): "Teniendo en cuenta lo que me dices, no haria un dashboard para administrador ya que solo puede crear usuarios."
- L3 (2026-12-06, user): "Si, podemos avanzar" — accepts the sequenced proposal.
- L4: Data available without schema changes: appointments (status pendiente/confirmado/atendido/ausente/cancelado), patients (birth_date, created_at, phone), account_movements (cargo/pago, method efectivo/transferencia, doctor_id, registered_by), patient_balances view per (patient, doctor), working_hours.
- L5: Seam check after parallel T2/T3: typecheck, lint, format, build pass. Haiku 11/11 PASS (occupancy shown as rounded integer %).
- L6 (2026-12-06, user): "Si" — fix review follow-ups 1 (silent failure closing an appointment) and 2 (capped/unbounded aggregate queries) before merging to main. Fixed inline: catch + network toast in doctor and secretary close flows; aggregates read page by page (fetchAll, 1000/page) with stable order. Verified: 2500 payments → Mi caja $2.500 (=SQL), 1200 debtors → $1.117.500 (=SQL); aborted server action shows the network toast and keeps the row; reconnecting closes it (DB ausente).
