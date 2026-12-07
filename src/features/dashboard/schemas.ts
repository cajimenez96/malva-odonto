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

const isoDate = z.iso.date();

/** Local calendar days (yyyy-MM-dd) computed by the browser; `movement_date` is a plain date. */
export const cashInputSchema = z.strictObject({
  today: isoDate,
  weekStart: isoDate,
  weekEnd: isoDate,
  monthStart: isoDate,
  monthEnd: isoDate,
});
export type CashInput = z.infer<typeof cashInputSchema>;

export type PaymentTotals = {
  efectivo: number;
  transferencia: number;
  total: number;
};

export type TopDebtor = {
  patient_id: string;
  first_name: string;
  last_name: string;
  balance: number;
};

export type MyCash = {
  today: PaymentTotals;
  week: PaymentTotals;
  month: PaymentTotals;
  totalDebt: number;
  debtorCount: number;
  topDebtors: TopDebtor[];
};

/**
 * The browser's local month: [from, to) instants plus how many times each weekday
 * (0 = Sunday) occurs in it, so the server never computes days in UTC.
 */
export const monthInputSchema = z.strictObject({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
  weekdayCounts: z.array(z.number().int().min(0).max(6)).length(7),
});
export type MonthInput = z.infer<typeof monthInputSchema>;

export type MyMonth = {
  attended: number;
  absent: number;
  newPatients: number;
  bookedMinutes: number;
  /** null when the odontologa has no working hours loaded. */
  workingMinutes: number | null;
};

/** Last attended visit at or before this instant (browser-local now minus 6 months). */
export const checkupsInputSchema = z.strictObject({
  cutoff: z.iso.datetime({ offset: true }),
});
export type CheckupsInput = z.infer<typeof checkupsInputSchema>;

export type CheckupDue = {
  patient_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  last_visit_at: string;
  doctor_name: string;
};

/** `rows` is capped for display; `total` counts every patient due. */
export type CheckupsDue = { rows: CheckupDue[]; total: number };
