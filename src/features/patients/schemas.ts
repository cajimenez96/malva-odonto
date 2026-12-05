import { z } from "zod";

import type { AnamnesisData } from "./anamnesis";

/** Optional text: trimmed, empty string becomes null. */
const optionalText = z
  .string()
  .trim()
  .max(120, "Máximo 120 caracteres")
  .transform((v) => (v === "" ? null : v));

export const quickPatientSchema = z.object({
  last_name: z.string().trim().min(1, "Ingresá el apellido").max(120),
  first_name: z.string().trim().min(1, "Ingresá el nombre").max(120),
  phone: z.string().trim().min(1, "Ingresá el teléfono").max(40),
  dni: z
    .string()
    .trim()
    .max(20, "Máximo 20 caracteres")
    .transform((v) => (v === "" ? null : v)),
  health_insurance: optionalText,
  birth_date: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Fecha inválida")
    .refine(
      (v) => v === "" || v <= new Date().toISOString().slice(0, 10),
      "La fecha no puede ser futura",
    )
    .transform((v) => (v === "" ? null : v)),
});

/** Raw form values (strings, as typed by the user). */
export type QuickPatientFormValues = z.input<typeof quickPatientSchema>;
/** Parsed payload (optional fields normalized to null). */
export type QuickPatientInput = z.output<typeof quickPatientSchema>;

export const patientSearchSchema = z.string().max(100);

/** Non-zero balance a patient has with one doctor (> 0 owes, < 0 credit). */
export type DoctorBalance = {
  doctor: { id: string; full_name: string; calendar_color: string };
  balance: number;
};

export type PatientListItem = {
  id: string;
  last_name: string;
  first_name: string;
  phone: string;
  dni: string | null;
  health_insurance: string | null;
  /** Per-doctor balances, non-zero only (empty = "Al día"). */
  balances: DoctorBalance[];
};

export type CreatedPatient = {
  id: string;
  last_name: string;
  first_name: string;
  phone: string;
  dni: string | null;
};

/** Full filiatory form (RF-10): quick-create rules plus the extra optional fields. */
export const patientUpdateSchema = quickPatientSchema.extend({
  health_insurance_number: optionalText,
  address: optionalText,
  city: optionalText,
  alt_phone: z
    .string()
    .trim()
    .max(40, "Máximo 40 caracteres")
    .transform((v) => (v === "" ? null : v)),
});

export type PatientFormValues = z.input<typeof patientUpdateSchema>;
export type PatientUpdateInput = z.output<typeof patientUpdateSchema>;

export const patientIdSchema = z.string().uuid();

/** Full patient row used by the detail view (header + filiatory form). */
export type PatientDetail = {
  id: string;
  last_name: string;
  first_name: string;
  phone: string;
  alt_phone: string | null;
  dni: string | null;
  birth_date: string | null;
  address: string | null;
  city: string | null;
  health_insurance: string | null;
  health_insurance_number: string | null;
  medical_alerts: string[];
  anamnesis: AnamnesisData;
  general_notes: string | null;
  /** Per-doctor balances, non-zero only (empty = "Al día"). */
  balances: DoctorBalance[];
};
