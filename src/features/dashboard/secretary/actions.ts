"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../../auth/queries";
import {
  secretaryRangeSchema,
  type DebtorRow,
  type RegisteredPayment,
  type SecretaryAppointment,
} from "./schemas";

const APPOINTMENT_SELECT = `id, patient_id, start_time, duration_minutes, status, notes,
  patient:patients!patient_id(id, first_name, last_name, phone, dni),
  doctor:profiles!doctor_id(id, full_name, calendar_color)`;

const MAX_DEBTORS = 10;

/** Resolves the secretaria from the session; user ids are never taken from the client. */
async function requireSecretary() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Sesión no válida" } as const;
  if (profile.role !== "secretaria") {
    return {
      ok: false,
      error: "No tenés permiso para ver este panel",
    } as const;
  }
  return { ok: true, profile } as const;
}

async function listAppointments(
  input: unknown,
  statuses: "not-cancelled" | "pendiente",
): Promise<ActionResult<SecretaryAppointment[]>> {
  const parsed = secretaryRangeSchema.safeParse(input);
  if (!parsed.success) return failure("Rango de fechas inválido");

  const auth = await requireSecretary();
  if (!auth.ok) return failure(auth.error);

  const supabase = await createClient();
  let query = supabase
    .from("appointments")
    .select(APPOINTMENT_SELECT)
    .gte("start_time", parsed.data.from)
    .lt("start_time", parsed.data.to)
    .order("start_time", { ascending: true });
  query =
    statuses === "pendiente"
      ? query.eq("status", "pendiente")
      : query.neq("status", "cancelado");
  const { data, error } = await query;
  if (error) return failure("No se pudieron cargar los turnos");

  return success((data ?? []) as unknown as SecretaryAppointment[]);
}

/** "Turnos de hoy": all doctors, cancelled excluded. */
export async function listTodayAppointments(input: unknown) {
  return listAppointments(input, "not-cancelled");
}

/** "Mañana sin confirmar": all doctors' pendiente appointments in the range. */
export async function listTomorrowPending(input: unknown) {
  return listAppointments(input, "pendiente");
}

/** "Pagos que registré hoy": own pago movements created in [from, to). */
export async function listMyPaymentsToday(
  input: unknown,
): Promise<ActionResult<RegisteredPayment[]>> {
  const parsed = secretaryRangeSchema.safeParse(input);
  if (!parsed.success) return failure("Rango de fechas inválido");

  const auth = await requireSecretary();
  if (!auth.ok) return failure(auth.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("account_movements")
    .select(
      `id, amount, payment_method,
       patient:patients!patient_id(id, first_name, last_name),
       doctor:profiles!doctor_id(id, full_name)`,
    )
    .eq("type", "pago")
    .is("voided_at", null)
    .eq("registered_by", auth.profile.id)
    .gte("created_at", parsed.data.from)
    .lt("created_at", parsed.data.to)
    .order("created_at", { ascending: true });
  if (error) return failure("No se pudieron cargar los pagos de hoy");

  const rows = (data ?? []) as unknown as RegisteredPayment[];
  return success(rows.map((r) => ({ ...r, amount: Number(r.amount) })));
}

/** "Pacientes con deuda": top debts (balance > 0) per patient/doctor account. */
export async function listDebtors(): Promise<ActionResult<DebtorRow[]>> {
  const auth = await requireSecretary();
  if (!auth.ok) return failure(auth.error);

  const supabase = await createClient();
  const { data: balances, error } = await supabase
    .from("patient_balances")
    .select("patient_id, doctor_id, balance")
    .gt("balance", 0)
    .order("balance", { ascending: false })
    .limit(MAX_DEBTORS);
  if (error) return failure("No se pudieron cargar las deudas");
  if (!balances || balances.length === 0) return success([]);

  const patientIds = [...new Set(balances.map((b) => b.patient_id as string))];
  const doctorIds = [...new Set(balances.map((b) => b.doctor_id as string))];
  const [patients, doctors] = await Promise.all([
    supabase
      .from("patients")
      .select("id, first_name, last_name")
      .in("id", patientIds),
    supabase.from("profiles").select("id, full_name").in("id", doctorIds),
  ]);
  if (patients.error || doctors.error) {
    return failure("No se pudieron cargar las deudas");
  }

  const patientById = new Map((patients.data ?? []).map((p) => [p.id, p]));
  const doctorById = new Map((doctors.data ?? []).map((d) => [d.id, d]));
  const rows: DebtorRow[] = [];
  for (const b of balances) {
    const patient = patientById.get(b.patient_id as string);
    const doctor = doctorById.get(b.doctor_id as string);
    if (!patient || !doctor) continue;
    rows.push({ patient, doctor, balance: Number(b.balance) });
  }
  return success(rows);
}
