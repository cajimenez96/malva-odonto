"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  dayRangeSchema,
  unclosedInputSchema,
  type DashboardAppointment,
} from "./schemas";

const SELECT = `id, patient_id, start_time, duration_minutes, status, notes,
  patient:patients!patient_id(id, first_name, last_name, phone, dni)`;

const MAX_UNCLOSED = 100;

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
