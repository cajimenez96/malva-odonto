import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === "" ? null : v));

const treatmentSchema = z
  .string()
  .trim()
  .min(1, "Ingresá el tratamiento realizado")
  .max(500, "Máximo 500 caracteres");

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresá la fecha");

/** Max fee, mirrors NUMERIC(12,2). */
const MAX_FEE = 9_999_999_999;

/**
 * Browser-side form values: everything is a string (inputs), the fee is parsed on submit.
 * `fee` accepts "55000", "55000.50" or "55000,50".
 */
export const evolutionFormSchema = z.object({
  evolution_date: dateSchema,
  tooth_number: z.string().trim().max(20, "Máximo 20 caracteres"),
  lesion_location: z.string().trim().max(200, "Máximo 200 caracteres"),
  treatment: treatmentSchema,
  rx_notes: z.string().trim().max(2000, "Máximo 2000 caracteres"),
  observations: z.string().trim().max(2000, "Máximo 2000 caracteres"),
  fee: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || parseFee(v) !== null,
      "Ingresá un monto mayor a 0",
    ),
});
export type EvolutionFormValues = z.input<typeof evolutionFormSchema>;

/** Returns the fee as a number > 0, or null when the text is not a valid positive amount. */
export function parseFee(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const n = Number(normalized);
  return n > 0 && n <= MAX_FEE ? n : null;
}

/**
 * "Registrar atención" dialog values (attended appointment). `amount` is optional and parsed
 * on submit with the es-AR rules of billing; `description` is stored as the evolution's
 * observations.
 */
export const attendedFormSchema = z.object({
  treatment: treatmentSchema,
  description: z.string().trim().max(2000, "Máximo 2000 caracteres"),
  tooth_number: z.string().trim().max(20, "Máximo 20 caracteres"),
  amount: z.string().trim(),
});
export type AttendedFormValues = z.input<typeof attendedFormSchema>;

const evolutionFields = {
  evolution_date: dateSchema,
  tooth_number: optionalText(20),
  lesion_location: optionalText(200),
  treatment: treatmentSchema,
  rx_notes: optionalText(2000),
  observations: optionalText(2000),
};

/**
 * Server payloads. Strict on purpose: `doctor_id` / `registered_by` / `patient_id` of an
 * existing row are never accepted from the client (they come from the session / the row).
 */
export const createEvolutionSchema = z.strictObject({
  patient_id: z.uuid("Paciente inválido"),
  /** Originating appointment (attended flow). Ownership is validated inside the RPC. */
  appointment_id: z.uuid("Turno inválido").nullish(),
  ...evolutionFields,
  fee: z
    .number({ error: "Ingresá un monto válido" })
    .gt(0, "El arancel debe ser mayor a 0")
    .max(MAX_FEE, "Monto demasiado alto")
    .nullable(),
});
export type CreateEvolutionPayload = z.input<typeof createEvolutionSchema>;

/** Update never touches the charge: no `fee` field. */
export const updateEvolutionSchema = z.strictObject(evolutionFields);
export type UpdateEvolutionPayload = z.input<typeof updateEvolutionSchema>;

export const evolutionIdSchema = z.uuid("Evolución inválida");
export const patientIdSchema = z.uuid("Paciente inválido");

export type EvolutionItem = {
  id: string;
  patient_id: string;
  doctor_id: string;
  evolution_date: string;
  tooth_number: string | null;
  lesion_location: string | null;
  treatment: string;
  rx_notes: string | null;
  observations: string | null;
  created_at: string;
  doctor: { id: string; full_name: string; calendar_color: string };
  /** Amount of the linked "cargo", when any. */
  fee: number | null;
};

export type EvolutionsPayload = {
  /** Session user id, resolved server-side (ownership checks in the UI). */
  currentUserId: string;
  evolutions: EvolutionItem[];
};

export type CreatedEvolution = { id: string; fee: number | null };
