import { z } from "zod";

import type { AppointmentStatus, PickedPatient } from "../../agenda/schemas";
import type { PaymentMethod } from "../../billing/schemas";

/** [from, to) in ISO instants, built by the browser from its local day. */
export const secretaryRangeSchema = z.strictObject({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
});
export type SecretaryRange = z.infer<typeof secretaryRangeSchema>;

export type DoctorRef = {
  id: string;
  full_name: string;
  calendar_color: string;
};

export type SecretaryAppointment = {
  id: string;
  patient_id: string;
  start_time: string;
  duration_minutes: number;
  status: AppointmentStatus;
  notes: string | null;
  patient: PickedPatient;
  doctor: DoctorRef;
};

export type RegisteredPayment = {
  id: string;
  amount: number;
  payment_method: PaymentMethod;
  patient: { id: string; first_name: string; last_name: string };
  doctor: { id: string; full_name: string };
};

export type DebtorRow = {
  patient: { id: string; first_name: string; last_name: string };
  doctor: { id: string; full_name: string };
  balance: number;
};
