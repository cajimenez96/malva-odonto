import { z } from "zod";

import type { AppointmentStatus, PickedPatient } from "../agenda/schemas";

/** [from, to) in ISO instants, built by the browser from its local day (same as the agenda). */
export const dayRangeSchema = z.strictObject({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
});
export type DayRange = z.infer<typeof dayRangeSchema>;

/** Appointments strictly before this instant (start of the browser's local "today"). */
export const unclosedInputSchema = z.strictObject({
  before: z.iso.datetime({ offset: true }),
});
export type UnclosedInput = z.infer<typeof unclosedInputSchema>;

export type DashboardAppointment = {
  id: string;
  patient_id: string;
  start_time: string;
  duration_minutes: number;
  status: AppointmentStatus;
  notes: string | null;
  patient: PickedPatient;
};
