import { z } from "zod";

/** Max amount, mirrors NUMERIC(12,2). */
const MAX_AMOUNT = 9_999_999_999;

export const PAYMENT_METHODS = ["efectivo", "transferencia"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
};

/**
 * Parses an es-AR friendly amount: "30000", "30.000", "30000,50", "1.250,5", "30000.50".
 * Returns the number, or null when the text is not a number (sign is kept so the
 * caller can tell "-100" apart from garbage).
 */
export function parseAmount(raw: string): number | null {
  let text = raw
    .trim()
    .replace(/^\$\s*/, "")
    .replace(/\s/g, "");
  if (text === "") return null;
  const negative = text.startsWith("-");
  if (negative) text = text.slice(1);

  let normalized: string;
  if (text.includes(",")) {
    // Comma is the decimal separator, dots are thousands.
    normalized = text.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    // "30.000" / "1.250.000": thousands separators.
    normalized = text.replace(/\./g, "");
  } else {
    normalized = text;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const n = Number(normalized);
  return negative ? -n : n;
}

const amountText = z
  .string()
  .trim()
  .superRefine((v, ctx) => {
    const n = parseAmount(v);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: "Ingresá un monto válido" });
    } else if (n <= 0) {
      ctx.addIssue({ code: "custom", message: "El monto debe ser mayor a 0" });
    } else if (n > MAX_AMOUNT) {
      ctx.addIssue({ code: "custom", message: "Monto demasiado alto" });
    }
  });

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresá la fecha");

const amountNumber = z
  .number({ error: "Ingresá un monto válido" })
  .gt(0, "El monto debe ser mayor a 0")
  .max(MAX_AMOUNT, "Monto demasiado alto");

const paymentMethodSchema = z.enum(PAYMENT_METHODS, {
  error: "Elegí un medio de pago",
});

const paymentNote = z
  .string()
  .trim()
  .max(500, "Máximo 500 caracteres")
  .transform((v) => (v === "" ? "Pago" : v));

const chargeDescription = z
  .string()
  .trim()
  .min(1, "Ingresá el concepto")
  .max(500, "Máximo 500 caracteres");

/** Browser-side form values: inputs are strings; the amount is parsed on submit. */
export const paymentFormSchema = z.object({
  movement_date: dateSchema,
  amount: amountText,
  payment_method: z
    .string()
    .refine((v) => (PAYMENT_METHODS as readonly string[]).includes(v), {
      message: "Elegí un medio de pago",
    }),
  description: z.string().trim().max(500, "Máximo 500 caracteres"),
});
export type PaymentFormValues = z.input<typeof paymentFormSchema>;

const chargeNotes = z.string().trim().max(1000, "Máximo 1000 caracteres");

export const chargeFormSchema = z.object({
  movement_date: dateSchema,
  amount: amountText,
  description: chargeDescription,
  notes: chargeNotes,
});
export type ChargeFormValues = z.input<typeof chargeFormSchema>;

/** Server payloads. `registered_by` is never accepted from the client. */
export const registerPaymentSchema = z.strictObject({
  patient_id: z.uuid("Paciente inválido"),
  /** Required for a secretaria (target doctor); ignored for an odontologa (always self). */
  doctor_id: z.uuid("Doctora inválida").optional(),
  movement_date: dateSchema,
  amount: amountNumber,
  payment_method: paymentMethodSchema,
  description: paymentNote,
});
export type RegisterPaymentPayload = z.input<typeof registerPaymentSchema>;

export const addChargeSchema = z.strictObject({
  patient_id: z.uuid("Paciente inválido"),
  movement_date: dateSchema,
  amount: amountNumber,
  description: chargeDescription,
  notes: chargeNotes.transform((v) => (v === "" ? null : v)),
});
export type AddChargePayload = z.input<typeof addChargeSchema>;

export const voidMovementSchema = z.strictObject({
  movementId: z.uuid("Movimiento inválido"),
  reason: z
    .string()
    .trim()
    .min(1, "Indicá el motivo de la anulación")
    .max(500, "Máximo 500 caracteres"),
});
export type VoidMovementPayload = z.input<typeof voidMovementSchema>;

/** Browser-side form values for the void dialog. */
export const voidFormSchema = z.object({
  reason: voidMovementSchema.shape.reason,
});
export type VoidFormValues = z.input<typeof voidFormSchema>;

export const correctMovementSchema = z.strictObject({
  movementId: z.uuid("Movimiento inválido"),
  movement_date: dateSchema,
  amount: amountNumber,
  payment_method: paymentMethodSchema.optional(),
  description: z.string().trim().max(500, "Máximo 500 caracteres"),
  notes: z.string().trim().max(1000, "Máximo 1000 caracteres").optional(),
});
export type CorrectMovementPayload = z.input<typeof correctMovementSchema>;

export const patientIdSchema = z.uuid("Paciente inválido");

export type MovementItem = {
  id: string;
  movement_date: string;
  type: "cargo" | "pago";
  amount: number;
  payment_method: PaymentMethod | null;
  description: string;
  /** Optional free-text detail of the movement. */
  notes: string | null;
  evolution_id: string | null;
  created_at: string;
  registered_by: { id: string; full_name: string } | null;
  /** Set when the movement was voided; it then stays visible but no longer counts. */
  voided_at: string | null;
  void_reason: string | null;
  voided_by: { id: string; full_name: string } | null;
};

export type AccountSummary = {
  totalCharges: number;
  totalPayments: number;
  /** > 0 the patient owes; < 0 credit in favor. */
  balance: number;
};

/** A doctor owning an account (profile data needed to label and color it). */
export type AccountDoctor = {
  id: string;
  full_name: string;
  calendar_color: string;
};

export type DoctorAccount = {
  doctor: AccountDoctor;
  summary: AccountSummary;
  movements: MovementItem[];
};

export type AccountPayload = {
  /** Logged-in user. An odontologa writes only in her own account; a secretaria collects in any. */
  currentUser: {
    id: string;
    full_name: string;
    role: "odontologa" | "secretaria" | "administrador";
  };
  /** One account per doctor (all doctors are always listed, zeros when empty). */
  accounts: DoctorAccount[];
};
