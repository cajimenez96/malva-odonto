Objective: Malva v2 improvements (branding, admin role + user management, own profile, working hours in agenda, attended-appointment flow).
Branch: feat/malva-v2 (from feat/malva-mvp) · Delivery: ask-on-risk · Checks: typecheck, lint, format:check, build + Haiku Playwright/psql tests (no unit test runner in repo).

## Specs
- S1 (MAL-17, branding + color semantics): "En la carpeta src/assets contamos con imagenes de la app, podriamos utilizar logotipo e isotipo, puedes decidir como quedaria mejor." Agreed: logotipo on /login; isotipo in sidebar header next to "Malva", mobile header and favicon (small generated icon). User: "antes de reemplazar naranja por dorado, tendria en cuenta para que usa el naranja, si es para algun error o para success". Agreed after audit: gold (from the logo) is a brand accent only (logo, decorative details, secondary buttons/badges), never a status; status "Atendido" chip/dot → neutral slate; "Cambios sin guardar" (odontogram text + tab dot) → warning amber. Update DESIGN.md accordingly.
- S2 (MAL-18, admin role + user management): "Podriamos generar un rol Administrador que pueda crear cualquiera de los usuarios." / "la creacion de usuarios solo lo puede ser un administrador, no doctores y no secretarias, solo un administrador." / "me gustaria separar los roles, prefiero yo ser administrador y que ellas hagan solo de doctoras + funcionalidades de secretarias". Agreed: new separate role 'administrador'; only it creates users (odontologa / secretaria) — server-only service-role key, never exposed to the client. Payment rules unchanged (user: "perfecto, mantengamos reglas"): each doctor collects only in her own account; secretaria collects on behalf of any doctor.
- S3 (MAL-19, own profile): "cada perfil o usuario (doctor o secretaria) podria ajustar su perfil, cambiando nombre, apellido, datos de contacto, foto de perfil y horario de trabajo." / "El email o se puede editar ya que es un usuario." (interpreted as: email is NOT editable — it is the login user).
- S4 (MAL-20, working hours in agenda): "si dejaria la posibilidad de que el doctor pueda cargar turnos fuera de sus turnos como urgencias, sin embargo, antes de guardar deberia aparecer una advertencia sobre lo que esta por suceder." Agreed: hours outside the doctor's schedule are shaded; saving outside them shows a confirmation ("Este turno está fuera del horario de atención de Dra. X. ¿Querés guardarlo igual?").
- S5 (MAL-21, attended flow): "al momento de modificar a atendido podriamos consultar al doctor si desea cargar un cargo manual, otra manera tambien podria ser que al momento de buscar el paciente pueda seleccionar la fila y no especificamente el nombre o agregrar un icono de lupa" / "al momento de realizar el registro podriamos no solo tener un campo de concepto sino tambien descripcion, para que se tenga registro de que fue lo que se hizo, tambien debe ser opcional." Agreed ("en cuanto al flujo estoy totalmente de acuerdo con vos"): marking "Atendido" opens skippable "Registrar atención" (concepto required, descripción optional, pieza optional, monto optional) that creates evolution + cargo atomically (existing RPC) linked to the appointment; manual charge gets optional descripción; whole patient row clickable with a ">" chevron (no magnifier).

## Tasks
- [x] T0 · S1–S5 · delegated (docs writer) · done: Product RF-21..27 + CU-04/05, Architecture §3/4/6, Planning Épica 6 MAL-17..21, DESIGN gold #DAAE5A brand-only. Parent removed unrequested "saldo en total" from RF-20.
- [ ] T1 · S1 · pending
- [ ] T2 · S2 · pending · Risk: item 2 (service-role key, user creation, role RLS)
- [ ] T3 · S3 · pending
- [ ] T4 · S4 · pending
- [ ] T5 · S5 · pending

## Log
- L1 (2026-12-05, user): "la pagina esta quedando increible, bastante intuitiva y facil de manejar. Te propongo mejoras, podriamos documentarlas tanto a nivel producto, arquitectura y planificacion y luego enviar a los agentes a trabajar para mantener la misma mecanica." + points 1–3 (quoted in S1–S5).
- L2 (2026-12-05, user): answers on orange audit, admin-only user creation, email, out-of-hours warning, flow agreement, separate admin role (quoted in S1–S4).
- L3 (2026-12-05, user): "perfecto, mantengamos reglas" — payment rules unchanged.
- L4: Orange audit: #FB923C used for "Atendido" status, odontogram "Cambios sin guardar", and secondary button/badge variant; not used for error/success. Gold would be confused with amber warning ("Ausente"), hence the semantic split.
- L5: Docs writer found clinical SELECT policies use USING (true) (patients, appointments, movements…) → v2 migration must exclude 'administrador' from clinical tables (T2).
