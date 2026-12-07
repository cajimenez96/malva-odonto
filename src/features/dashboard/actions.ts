"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import { workingMinutesForMonth } from "./components/doctor-stats/calc";
import {
  cashInputSchema,
  dayRangeSchema,
  monthInputSchema,
  unclosedInputSchema,
  type DashboardAppointment,
  type MyCash,
  type MyMonth,
  type PaymentTotals,
} from "./schemas";

const SELECT = `id, patient_id, start_time, duration_minutes, status, notes,
  patient:patients!patient_id(id, first_name, last_name, phone, dni)`;

/** "Turnos sin cerrar" is a to-do list: show the oldest 100; closing them reveals the rest. */
const MAX_UNCLOSED = 100;
const TOP_DEBTORS = 5;
const ID_CHUNK = 100;
/** Page size for aggregates: totals are summed over every row, never over a capped sample. */
const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Reads every row of a query page by page, so sums and counts are exact no
 * matter how many rows match. `page(from, to)` must apply a stable order.
 */
async function fetchAll<T>(
  page: (from: number, to: number) => Page<T>,
): Promise<{ data: T[]; error: boolean }> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) return { data: rows, error: true };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return { data: rows, error: false };
  }
}

/** Resolves the odontologa from the session; the doctor id is never taken from the client. */
async function requireDoctor() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Sesión no válida" } as const;
  if (profile.role !== "odontologa") {
    return {
      ok: false,
      error: "No tenés permiso para ver este panel",
    } as const;
  }
  return { ok: true, profile } as const;
}

/** "Mi día": own appointments in [from, to), cancelled excluded, ordered by time. */
export async function listMyDay(
  input: unknown,
): Promise<ActionResult<DashboardAppointment[]>> {
  const parsed = dayRangeSchema.safeParse(input);
  if (!parsed.success) return failure("Rango de fechas inválido");

  const auth = await requireDoctor();
  if (!auth.ok) return failure(auth.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(SELECT)
    .eq("doctor_id", auth.profile.id)
    .neq("status", "cancelado")
    .gte("start_time", parsed.data.from)
    .lt("start_time", parsed.data.to)
    .order("start_time", { ascending: true });
  if (error) return failure("No se pudieron cargar los turnos de hoy");

  return success((data ?? []) as unknown as DashboardAppointment[]);
}

/** "Turnos sin cerrar": own pendiente/confirmado appointments before `before`, oldest first. */
export async function listUnclosedAppointments(
  input: unknown,
): Promise<ActionResult<DashboardAppointment[]>> {
  const parsed = unclosedInputSchema.safeParse(input);
  if (!parsed.success) return failure("Fecha inválida");

  const auth = await requireDoctor();
  if (!auth.ok) return failure(auth.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(SELECT)
    .eq("doctor_id", auth.profile.id)
    .in("status", ["pendiente", "confirmado"])
    .lt("start_time", parsed.data.before)
    .order("start_time", { ascending: true })
    .limit(MAX_UNCLOSED);
  if (error) return failure("No se pudieron cargar los turnos sin cerrar");

  return success((data ?? []) as unknown as DashboardAppointment[]);
}

const emptyTotals = (): PaymentTotals => ({
  efectivo: 0,
  transferencia: 0,
  total: 0,
});

/** "Mi caja": own-account payments by period/method, plus total debt and top debtors. */
export async function getMyCash(input: unknown): Promise<ActionResult<MyCash>> {
  const parsed = cashInputSchema.safeParse(input);
  if (!parsed.success) return failure("Fechas inválidas");

  const auth = await requireDoctor();
  if (!auth.ok) return failure(auth.error);
  const doctorId = auth.profile.id;
  const { today, weekStart, weekEnd, monthStart, monthEnd } = parsed.data;
  const from = weekStart < monthStart ? weekStart : monthStart;
  const to = weekEnd > monthEnd ? weekEnd : monthEnd;

  const supabase = await createClient();
  const [payments, balances] = await Promise.all([
    fetchAll((start, end) =>
      supabase
        .from("account_movements")
        .select("movement_date, amount, payment_method")
        .eq("doctor_id", doctorId)
        .eq("type", "pago")
        .is("voided_at", null)
        .gte("movement_date", from)
        .lte("movement_date", to)
        .order("id")
        .range(start, end),
    ),
    fetchAll((start, end) =>
      supabase
        .from("patient_balances")
        .select("patient_id, balance")
        .eq("doctor_id", doctorId)
        .gt("balance", 0)
        .order("balance", { ascending: false })
        .order("patient_id")
        .range(start, end),
    ),
  ]);
  if (payments.error || balances.error) {
    return failure("No se pudo cargar Mi caja");
  }

  const totals = {
    today: emptyTotals(),
    week: emptyTotals(),
    month: emptyTotals(),
  };
  for (const p of payments.data ?? []) {
    const method =
      p.payment_method === "transferencia" ? "transferencia" : "efectivo";
    const amount = Number(p.amount);
    const d = p.movement_date;
    const buckets: PaymentTotals[] = [];
    if (d === today) buckets.push(totals.today);
    if (d >= weekStart && d <= weekEnd) buckets.push(totals.week);
    if (d >= monthStart && d <= monthEnd) buckets.push(totals.month);
    for (const b of buckets) {
      b[method] += amount;
      b.total += amount;
    }
  }

  const debtors = (balances.data ?? []).filter(
    (b): b is { patient_id: string; balance: number } =>
      b.patient_id !== null && b.balance !== null,
  );
  const totalDebt = debtors.reduce((sum, b) => sum + Number(b.balance), 0);
  const top = debtors.slice(0, TOP_DEBTORS);

  let topDebtors: MyCash["topDebtors"] = [];
  if (top.length > 0) {
    const { data: patients, error } = await supabase
      .from("patients")
      .select("id, first_name, last_name")
      .in(
        "id",
        top.map((b) => b.patient_id),
      );
    if (error) return failure("No se pudo cargar Mi caja");
    const byId = new Map((patients ?? []).map((p) => [p.id, p]));
    topDebtors = top.flatMap((b) => {
      const p = byId.get(b.patient_id);
      return p
        ? [
            {
              patient_id: b.patient_id,
              first_name: p.first_name,
              last_name: p.last_name,
              balance: Number(b.balance),
            },
          ]
        : [];
    });
  }

  return success({
    ...totals,
    totalDebt,
    debtorCount: debtors.length,
    topDebtors,
  });
}

/** "Mi mes": attended/absent counts, new patients and booked vs working minutes. */
export async function getMyMonth(
  input: unknown,
): Promise<ActionResult<MyMonth>> {
  const parsed = monthInputSchema.safeParse(input);
  if (!parsed.success) return failure("Rango de fechas inválido");

  const auth = await requireDoctor();
  if (!auth.ok) return failure(auth.error);
  const doctorId = auth.profile.id;
  const { from, to, weekdayCounts } = parsed.data;

  const supabase = await createClient();
  const [appointments, hours] = await Promise.all([
    fetchAll((start, end) =>
      supabase
        .from("appointments")
        .select("patient_id, status, duration_minutes")
        .eq("doctor_id", doctorId)
        .neq("status", "cancelado")
        .gte("start_time", from)
        .lt("start_time", to)
        .order("id")
        .range(start, end),
    ),
    supabase
      .from("working_hours")
      .select("weekday, start_time, end_time")
      .eq("profile_id", doctorId),
  ]);
  if (appointments.error || hours.error) {
    return failure("No se pudo cargar Mi mes");
  }

  const rows = appointments.data ?? [];
  const attended = rows.filter((a) => a.status === "atendido").length;
  const absent = rows.filter((a) => a.status === "ausente").length;
  const bookedMinutes = rows.reduce((sum, a) => sum + a.duration_minutes, 0);

  // New = no non-cancelled appointment with her before this month.
  const patientIds = [...new Set(rows.map((a) => a.patient_id))];
  const returning = new Set<string>();
  for (let i = 0; i < patientIds.length; i += ID_CHUNK) {
    const chunk = patientIds.slice(i, i + ID_CHUNK);
    const prior = await fetchAll((start, end) =>
      supabase
        .from("appointments")
        .select("patient_id")
        .eq("doctor_id", doctorId)
        .neq("status", "cancelado")
        .lt("start_time", from)
        .in("patient_id", chunk)
        .order("id")
        .range(start, end),
    );
    if (prior.error) return failure("No se pudo cargar Mi mes");
    for (const r of prior.data) returning.add(r.patient_id);
  }
  const newPatients = patientIds.filter((id) => !returning.has(id)).length;

  const workingHours = hours.data ?? [];
  const workingMinutes =
    workingHours.length === 0
      ? null
      : workingMinutesForMonth(workingHours, weekdayCounts);

  return success({
    attended,
    absent,
    newPatients,
    bookedMinutes,
    workingMinutes,
  });
}
