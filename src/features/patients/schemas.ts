import { z } from "zod";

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

export type PatientListItem = {
  id: string;
  last_name: string;
  first_name: string;
  phone: string;
  dni: string | null;
  health_insurance: string | null;
  balance: number;
};

export type CreatedPatient = {
  id: string;
  last_name: string;
  first_name: string;
  phone: string;
  dni: string | null;
};
