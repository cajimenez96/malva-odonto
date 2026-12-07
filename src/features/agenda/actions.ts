"use server";

import { z } from "zod";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  appointmentIdSchema,
  appointmentRangeSchema,
  createAppointmentSchema,
  updateAppointmentSchema,
  type AgendaAppointment,
  type AgendaDoctor,
  type AppointmentRange,
  type AppointmentsPayload,
  type WorkingHoursByDoctor,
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
       patient:patients!patient_id(id, first_name, last_name, phone),
       doctor:profiles!doctor_id(id, full_name, calendar_color)`,
    )
    .lt("start_time", parsed.data.to)
    .gt("end_time", parsed.data.from)
    .order("start_time", { ascending: true });

  if (error) return failure("No se pudieron cargar los turnos");

  return success({
    currentUserId: profile.id,
    currentUserName: profile.full_name,
    currentUserRole: profile.role,
    appointments: (data ?? []) as unknown as AgendaAppointment[],
  });
}

/** Whether an evolution is already linked to the appointment (attended flow is offered once). */
export async function hasAppointmentEvolution(
  appointmentId: string,
): Promise<ActionResult<{ linked: boolean }>> {
  const parsedId = appointmentIdSchema.safeParse(appointmentId);
  if (!parsedId.success) return failure("Turno inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_evolutions")
    .select("id")
    .eq("appointment_id", parsedId.data)
    .limit(1);
  if (error) return failure("No se pudo verificar la atención del turno");
  return success({ linked: (data ?? []).length > 0 });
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

/** Weekly working hours of every doctor (readable by any authenticated user), keyed by profile id. */
export async function listWorkingHours(): Promise<
  ActionResult<WorkingHoursByDoctor>
> {
  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("working_hours")
    .select("profile_id, weekday, start_time, end_time")
    .order("weekday")
    .order("start_time");
  if (error) return failure("No se pudieron cargar los horarios de atención");

  const byDoctor: WorkingHoursByDoctor = {};
  for (const h of data ?? []) {
    (byDoctor[h.profile_id] ??= []).push({
      weekday: h.weekday,
      start_time: h.start_time.slice(0, 5),
      end_time: h.end_time.slice(0, 5),
    });
  }
  return success(byDoctor);
}

/**
 * Creates an appointment. `created_by` comes from the session. `doctor_id` comes from the
 * payload only for a secretaria (validated as an active odontologa); for an odontologa it is
 * always the session id and any client value is ignored. Status uses the DB default.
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

  let doctorId = profile.id;
  if (profile.role === "secretaria") {
    const requested = parsed.data.doctor_id;
    if (!requested) {
      return failure("Seleccioná una odontóloga", {
        doctor_id: ["Seleccioná una odontóloga"],
      });
    }
    const { data: doctor } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", requested)
      .eq("role", "odontologa")
      .eq("is_active", true)
      .maybeSingle();
    if (!doctor) {
      return failure("La odontóloga seleccionada no es válida", {
        doctor_id: ["La odontóloga seleccionada no es válida"],
      });
    }
    doctorId = doctor.id;
  } else if (profile.role !== "odontologa") {
    return failure("No tenés permiso para realizar esta acción");
  }

  const { data, error } = await supabase
    .from("appointments")
    .insert({
      patient_id: parsed.data.patient_id,
      start_time: parsed.data.start_time,
      duration_minutes: parsed.data.duration_minutes,
      notes: parsed.data.notes,
      doctor_id: doctorId,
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

const FORBIDDEN_MESSAGE = "No tenés permiso para modificar este turno";

/**
 * Updates date/time, duration, notes and status. Ownership is enforced by RLS (a doctor can
 * only update own appointments; a secretaria any). RLS filters rows silently, so "0 rows affected" is treated
 * as a permission failure instead of trusting the UI.
 */
export async function updateAppointment(
  id: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsedId = appointmentIdSchema.safeParse(id);
  if (!parsedId.success) return failure("Turno inválido");

  const parsed = updateAppointmentSchema.safeParse(input);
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
    .update({
      start_time: parsed.data.start_time,
      duration_minutes: parsed.data.duration_minutes,
      notes: parsed.data.notes,
      status: parsed.data.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsedId.data)
    .select("id");

  if (error) {
    if (error.code === "42501") return failure(FORBIDDEN_MESSAGE);
    if (error.code === "23514") {
      return failure("La duración del turno no es válida", {
        duration_minutes: ["La duración del turno no es válida"],
      });
    }
    return failure("No se pudo actualizar el turno. Intentá de nuevo");
  }
  if (!data || data.length === 0) return failure(FORBIDDEN_MESSAGE);

  return success({ id: data[0].id });
}

/** Deletes an appointment. Same RLS / "0 rows affected" handling as `updateAppointment`. */
export async function deleteAppointment(
  id: string,
): Promise<ActionResult<{ id: string }>> {
  const parsedId = appointmentIdSchema.safeParse(id);
  if (!parsedId.success) return failure("Turno inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .delete()
    .eq("id", parsedId.data)
    .select("id");

  if (error) {
    if (error.code === "42501") return failure(FORBIDDEN_MESSAGE);
    return failure("No se pudo eliminar el turno. Intentá de nuevo");
  }
  if (!data || data.length === 0) return failure(FORBIDDEN_MESSAGE);

  return success({ id: data[0].id });
}
