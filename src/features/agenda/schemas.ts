import { z } from "zod";

import type { Database } from "@/types/database.types";

export type AppointmentStatus =
  Database["public"]["Enums"]["appointment_status"];

export const appointmentRangeSchema = z.object({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
});
export type AppointmentRange = z.infer<typeof appointmentRangeSchema>;

export type AgendaAppointment = {
  id: string;
  patient_id: string;
  doctor_id: string;
  start_time: string;
  duration_minutes: number;
  end_time: string | null;
  status: AppointmentStatus;
  notes: string | null;
  patient: { id: string; first_name: string; last_name: string; phone: string };
  doctor: { id: string; full_name: string; calendar_color: string };
};

export type AgendaDoctor = {
  id: string;
  full_name: string;
  calendar_color: string;
};

export type WorkingHoursSlot = {
  weekday: number;
  start_time: string;
  end_time: string;
};

/** Weekly schedule per doctor id ("HH:MM" local times, weekday 0 = Sunday). */
export type WorkingHoursByDoctor = Record<string, WorkingHoursSlot[]>;

export type AppointmentsPayload = {
  /** Session user id, resolved server-side. Used for "Mis turnos" and ownership checks. */
  currentUserId: string;
  /** Session user's full name (shown as the read-only "Profesional" in the appointment dialog). */
  currentUserName: string;
  /** Session user's role: a secretaria manages any doctor's appointments, a doctor only her own. */
  currentUserRole: Database["public"]["Enums"]["user_role"];
  appointments: AgendaAppointment[];
};

export type AgendaView = "day" | "week";
export type AgendaFilter = "all" | "mine";

/** Max appointment length, mirrors the DB CHECK (duration_minutes <= 480). */
export const MAX_DURATION_MINUTES = 480;
export const DEFAULT_DURATION_MINUTES = 30;

export const durationSchema = z
  .number({ error: "Ingresá la duración" })
  .int("La duración debe ser un número entero")
  .gt(0, "La duración debe ser mayor a 0")
  .max(
    MAX_DURATION_MINUTES,
    `La duración no puede superar ${MAX_DURATION_MINUTES} minutos`,
  );

const notesSchema = z.string().trim().max(1000, "Máximo 1000 caracteres");

/** Browser-side form values (local date + time). Converted to an ISO instant before sending. */
export const appointmentFormSchema = z.object({
  patient_id: z.string().uuid("Seleccioná un paciente"),
  doctor_id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresá la fecha"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Ingresá la hora"),
  duration_minutes: durationSchema,
  notes: notesSchema,
});
export type AppointmentFormValues = z.input<typeof appointmentFormSchema>;

/**
 * Server payload. Strict on purpose: `created_by` / `status` are never accepted from the
 * client, so any extra key is rejected. `doctor_id` is read only for a secretaria (who books
 * on behalf of a doctor, validated server-side); for a doctor it is ignored and the session id is used.
 */
export const createAppointmentSchema = z.strictObject({
  patient_id: z.string().uuid("Seleccioná un paciente"),
  start_time: z.iso.datetime({ offset: true, error: "Fecha u hora inválida" }),
  duration_minutes: durationSchema,
  notes: notesSchema.transform((v) => (v === "" ? null : v)),
  doctor_id: z.uuid("Seleccioná una odontóloga").optional(),
});
export type CreateAppointmentPayload = z.input<typeof createAppointmentSchema>;

export const APPOINTMENT_STATUSES = [
  "pendiente",
  "confirmado",
  "atendido",
  "ausente",
  "cancelado",
] as const satisfies readonly AppointmentStatus[];

/**
 * Update payload. Strict: `doctor_id`, `created_by` and `patient_id` are never accepted
 * from the client (ownership is enforced server-side + RLS).
 */
export const updateAppointmentSchema = z.strictObject({
  start_time: z.iso.datetime({ offset: true, error: "Fecha u hora inválida" }),
  duration_minutes: durationSchema,
  notes: notesSchema.transform((v) => (v === "" ? null : v)),
  status: z.enum(APPOINTMENT_STATUSES, { error: "Estado inválido" }),
});
export type UpdateAppointmentPayload = z.input<typeof updateAppointmentSchema>;

export const appointmentIdSchema = z.uuid("Turno inválido");

/** Builds the ISO instant from the browser's local date ("yyyy-MM-dd") and time ("HH:mm"). */
export function toStartTimeIso(date: string, time: string): string | null {
  const d = new Date(`${date}T${time}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export type PickedPatient = {
  id: string;
  last_name: string;
  first_name: string;
  phone: string;
  dni: string | null;
};
