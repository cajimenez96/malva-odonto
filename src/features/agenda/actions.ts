"use server";

import { z } from "zod";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  appointmentRangeSchema,
  createAppointmentSchema,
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
    currentUserName: profile.full_name,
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

/**
 * Creates an appointment. `doctor_id` and `created_by` come from the session, never from
 * the input (the schema is strict and has no such field). Status uses the DB default.
 */
export async function createAppointment(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createAppointmentSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos del turno",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .insert({
      patient_id: parsed.data.patient_id,
      start_time: parsed.data.start_time,
      duration_minutes: parsed.data.duration_minutes,
      notes: parsed.data.notes,
      doctor_id: profile.id,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "42501") {
      return failure("No tenés permiso para realizar esta acción");
    }
    if (error.code === "23503") {
      return failure("El paciente seleccionado no existe", {
        patient_id: ["El paciente seleccionado no existe"],
      });
    }
    if (error.code === "23514") {
      return failure("La duración del turno no es válida", {
        duration_minutes: ["La duración del turno no es válida"],
      });
    }
    return failure("No se pudo crear el turno. Intentá de nuevo");
  }

  return success({ id: data.id });
}
