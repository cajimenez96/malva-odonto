Objective: v3 improvements — admin password reset with forced change, voiding account movements, security headers + error monitoring, WhatsApp appointment reminders, check-up reminders.
Branch: feat/v3 (from main cd2f8d7) · Delivery: ask-on-risk · Checks: typecheck, lint, format:check, build + Playwright/psql tests (no unit test runner).

## Specs
- S1 (scope): User chose from the improvement analysis "1, 2 y 6" (problems) and "#7 recordatorio de turnos por whatsapp" and "13" (features), and asked: "Podriamos documentar estas nuevas funcionalidades y mejoras que mencionas antes de comenzar a trabajar".
- S2 (MAL-25, RF-32/33): see Planning.md `MAL-25`. User: "no usaremos correos electronicos de renovacion, mejor haremos que la renovacion sea via admin. el admin reinicia, le da la contraseña a la doctora/secretaria y al ingresar solicitan que las actualice". No email recovery; admin sets a temporary password; forced change on next login.
- S3 (MAL-26, RF-34): see Planning.md `MAL-26`. Void a cargo/pago with mandatory reason; who/when recorded; excluded from balance and panel totals; never edited or deleted. User: "solo doctoras pueden anular movimientos" → only the odontóloga, on her own account.
- S4 (MAL-27, RG-07/08): see Planning.md `MAL-27`. Security headers (CSP etc.) + production error monitoring without patient data. Monitoring service not chosen yet.
- S5 (MAL-28, RF-35): see Planning.md `MAL-28`. wa.me link with prefilled reminder; no WhatsApp API.
- S6 (MAL-29, RF-36): see Planning.md `MAL-29`. Patients whose last `atendido` is ≥ 6 months ago and with no future appointment.

## Tasks
- [x] T0 · S1–S6 · inline · docs: Product RG-07/08 + Módulo 8 (RF-32..36), Planning Épica 8 (MAL-25..29)
- [x] T1 · S2 · MAL-25 · delegated (user-mandated Sonnet writer + Haiku test) · done: must_change_password flag (guarded by trigger), admin reset dialog, /cambiar-contrasena forced change, proxy gating; signIn redirects flagged users directly · Risk: items 1, 2 (migration on profiles, auth guard)
- [x] T2 · S3 · MAL-26 · delegated (user-mandated Sonnet writer + Haiku test) · done: voided_at/voided_by/void_reason + void_account_movement RPC (odontologa, own account, FOR UPDATE), patient_balances excludes voided, dashboards filter voided, history shows Anulado, Anular only for owner doctor · Risk: items 1, 2 (migration, view, RPC permission)
- [ ] T3 · S4 · MAL-27 · Risk: items 2, 5 (headers, new dependency)
- [ ] T4 · S5 · MAL-28
- [ ] T5 · S6 · MAL-29 (reuses T4 helper)

## Log
- L1 (2026-12-07, user): "En cuanto a los problemas que encontraste si me gustaria trabajar con: 1, 2 y 6. En cuanto a funcionalidades, me parecen perefcto poder trabajar con lo siguiente: 1 y 13. Podriamos documentar estas nuevas funcionalidades y mejoras que mencionas antes de comenzar a trabajar"
- L2 (2026-12-07, user): "Tienes razon, fue mi culpa. si me refiero al #7 recordatorio de turnos por whatsapp"
- L3 (2026-12-07, user): "no usaremos correos electronicos de renovacion, mejor haremos que la renovacion sea via admin. el admin reinicia, le da la contraseña a la doctora/secretaria y al ingresar solicitan que las actualice" → S2 rewritten, Product RF-32/33 and Planning MAL-25 updated (SMTP note dropped).
- L4 (2026-12-07, user): "solo doctoras pueden anular movimientos" → S3 rewritten; Product RF-34 and Planning MAL-26 updated (own account only).
- L5: T1 verified. Haiku 6/10 PASS first run; cases 1/5b/6/7 blocked because the test server lacked SUPABASE_SERVICE_ROLE_KEY (local .env.local). Parent reran them with the local service key injected: admin reset toast, no reset on admin row, same-password error "distinta de la temporal", change → /inicio, flag cleared, relogin direct. Found URL staying at /inicio while the change form showed after login → signIn now redirects flagged users to /cambiar-contrasena; retest OK. Trigger proof 42501 for non-admin.
- L6: RDD review of 8748546 (lenses risk, reliability) granted by user, approved and acknowledged (review-bf4f34cf5d401b5c). Non-blocking advisories: R1-001 proxy gating src/proxy.ts:37-58; R1-002 reset does not revoke the user's open sessions (users/actions.ts:245); R3-001 if clearing the flag fails after the password changed, retry shows "distinta de la temporal" (auth/actions.ts:89-113); R3-002 suggestion at auth/actions.ts:58-70. Production needs migration 20261207000000 when merged.
- L7: Stop hook asked to review the whole branch (cd2f8d7..6eb5750). User granted; 4-lens review (review-2b4b2d9212d05ee0) approved and acknowledged. Non-blocking advisories: R3-002/R4-001 middleware.ts:48 — any profiles query error (e.g. code deployed before the migration adds must_change_password) signs every user out → deploy order: run the migration BEFORE merging to main; R2-001 trigger exception name no longer matches the guarded columns; plus the earlier proxy/sessions/flag-clear notes.
- L8: T2 verified. Writer psql proofs: own void ok (balance 400→500), other doctor/secretaria → not_allowed (42501), twice → already_voided, blank → invalid_reason, direct UPDATE as authenticated → 0 rows. Haiku 7/7 PASS: empty reason error, void with reason → Anulado + motivo + strike-through, balance 6000→10000, Mi caja efectivo 4000→0, Anular only on the owner doctor's movements, none for secretaria. Voided evolution fee is hidden (fee=null). Prod needs migration 20261207000100 before merge.
- L9: RDD review of a1ca322 escalated (item 2: SECURITY DEFINER RPC), user granted; approved and acknowledged. Non-blocking advisories: R1-001 void columns (migration:5-17) — insert policy does not forbid inserting an already-voided row; R3-001 any validation failure shows the reason message (billing/actions.ts:224-249); R3-002 view filter (migration:79).
