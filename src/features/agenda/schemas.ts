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
  patient: { id: string; first_name: string; last_name: string };
  doctor: { id: string; full_name: string; calendar_color: string };
};

export type AgendaDoctor = {
  id: string;
  full_name: string;
  calendar_color: string;
};

export type AppointmentsPayload = {
  /** Session user id, resolved server-side. Used for "Mis turnos" and ownership checks. */
  currentUserId: string;
  appointments: AgendaAppointment[];
};

export type AgendaView = "day" | "week";
export type AgendaFilter = "all" | "mine";
