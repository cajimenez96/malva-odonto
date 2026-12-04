"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  appointmentRangeSchema,
  type AgendaAppointment,
  type AgendaDoctor,
  type AppointmentRange,
  type AppointmentsPayload,
} from "./schemas";

/** Appointments overlapping [from, to), with patient name and doctor info. */
export async function listAppointments(
  range: AppointmentRange,
): Promise<ActionResult<AppointmentsPayload>> {
  const parsed = appointmentRangeSchema.safeParse(range);
  if (!parsed.success) return failure("Rango de fechas inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(
      `id, patient_id, doctor_id, start_time, duration_minutes, end_time, status, notes,
       patient:patients!patient_id(id, first_name, last_name),
       doctor:profiles!doctor_id(id, full_name, calendar_color)`,
    )
    .lt("start_time", parsed.data.to)
    .gt("end_time", parsed.data.from)
    .order("start_time", { ascending: true });

  if (error) return failure("No se pudieron cargar los turnos");

  return success({
    currentUserId: profile.id,
    appointments: (data ?? []) as unknown as AgendaAppointment[],
  });
}

/** Active doctors, for the agenda color legend. */
export async function listDoctors(): Promise<ActionResult<AgendaDoctor[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, calendar_color")
    .eq("is_active", true)
    .eq("role", "odontologa")
    .order("full_name", { ascending: true });
  if (error) return failure("No se pudieron cargar las doctoras");
  return success(data ?? []);
}
