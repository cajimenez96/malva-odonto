"use server";

import { z } from "zod";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import { listAccountDoctors } from "./doctors";
import {
  addChargeSchema,
  correctMovementSchema,
  patientIdSchema,
  registerPaymentSchema,
  voidMovementSchema,
  type AccountPayload,
  type AccountSummary,
  type MovementItem,
  type PaymentMethod,
} from "./schemas";

/** Maps a Postgres error to a friendly Spanish message (never the raw DB error). */
function insertFailure(error: { code?: string; message?: string }) {
  if (error.code === "23514") {
    if (error.message?.includes("chk_payment_method")) {
      return failure("Elegí un medio de pago", {
        payment_method: ["Elegí un medio de pago"],
      });
    }
    return failure("El monto debe ser mayor a 0", {
      amount: ["El monto debe ser mayor a 0"],
    });
  }
  if (error.code === "23503") return failure("El paciente no existe");
  if (error.code === "42501") {
    return failure(
      "No tenés permiso para registrar este movimiento en esa cuenta.",
    );
  }
  return failure("No se pudo registrar el movimiento. Intentá de nuevo");
}

/**
 * One account per doctor (balance from `patient_balances`; no row = zeros) with its
 * movements, newest first. Both doctors can read both accounts; writes are RLS-limited.
 */
export async function getAccount(
  patientId: string,
): Promise<ActionResult<AccountPayload>> {
  const parsedId = patientIdSchema.safeParse(patientId);
  if (!parsedId.success) return failure("Paciente inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const [doctorsRes, balanceRes, movementsRes] = await Promise.all([
    listAccountDoctors(supabase),
    supabase
      .from("patient_balances")
      .select("doctor_id, total_charges, total_payments, balance")
      .eq("patient_id", parsedId.data),
    supabase
      .from("account_movements")
      .select(
        `id, doctor_id, movement_date, type, amount, payment_method, description,
         notes, evolution_id, created_at, voided_at, void_reason,
         registered_by:profiles!registered_by(id, full_name),
         voided_by:profiles!voided_by(id, full_name)`,
      )
      .eq("patient_id", parsedId.data)
      .order("movement_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (doctorsRes.error || balanceRes.error || movementsRes.error) {
    return failure("No se pudo cargar la cuenta corriente");
  }

  const summaryByDoctor = new Map<string, AccountSummary>(
    (balanceRes.data ?? []).map((b) => [
      b.doctor_id,
      {
        totalCharges: Number(b.total_charges ?? 0),
        totalPayments: Number(b.total_payments ?? 0),
        balance: Number(b.balance ?? 0),
      },
    ]),
  );

  const movementsByDoctor = new Map<string, MovementItem[]>();
  for (const { doctor_id, ...m } of movementsRes.data ?? []) {
    const item = { ...m, amount: Number(m.amount) } as unknown as MovementItem;
    const list = movementsByDoctor.get(doctor_id) ?? [];
    list.push(item);
    movementsByDoctor.set(doctor_id, list);
  }

  return success({
    currentUser: {
      id: profile.id,
      full_name: profile.full_name,
      role: profile.role,
    },
    accounts: doctorsRes.data.map((doctor) => ({
      doctor,
      summary: summaryByDoctor.get(doctor.id) ?? {
        totalCharges: 0,
        totalPayments: 0,
        balance: 0,
      },
      movements: movementsByDoctor.get(doctor.id) ?? [],
    })),
  });
}

/**
 * Registers a "pago". An odontologa always pays into her own account (client `doctor_id`
 * ignored). A secretaria must send `doctor_id` (an odontologa) and collects on her behalf.
 * `registered_by` always comes from the session.
 */
export async function registerPayment(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = registerPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos del pago",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { doctor_id: requestedDoctorId, ...payment } = parsed.data;

  let doctorId = profile.id;
  if (profile.role === "secretaria") {
    if (!requestedDoctorId) {
      return failure("Elegí la doctora que cobra", {
        doctor_id: ["Elegí la doctora que cobra"],
      });
    }
    const { data: doctor, error: doctorError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", requestedDoctorId)
      .eq("role", "odontologa")
      .maybeSingle();
    if (doctorError) return failure("No se pudo validar la doctora");
    if (!doctor) return failure("La doctora elegida no es válida");
    doctorId = doctor.id;
  }

  const { data, error } = await supabase
    .from("account_movements")
    .insert({
      ...payment,
      type: "pago",
      doctor_id: doctorId,
      registered_by: profile.id,
    })
    .select("id")
    .single();

  if (error) return insertFailure(error);
  return success({ id: data.id });
}

/** Adds a manual "cargo" (no payment method) to the session doctor's own account. */
export async function addManualCharge(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = addChargeSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos del cargo",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  if (profile.role !== "odontologa") {
    return failure("Solo las odontólogas pueden agregar cargos.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("account_movements")
    .insert({
      ...parsed.data,
      type: "cargo",
      payment_method: null,
      doctor_id: profile.id,
      registered_by: profile.id,
    })
    .select("id")
    .single();

  if (error) return insertFailure(error);
  return success({ id: data.id });
}

/** Maps a `void_account_movement` RPC error to a friendly Spanish message. */
function voidFailure(error: { code?: string; message?: string }) {
  if (error.code === "42501") return failure("No podés anular este movimiento");
  if (error.message?.includes("already_voided")) {
    return failure("El movimiento ya está anulado");
  }
  if (error.message?.includes("invalid_reason")) {
    return failure("Indicá el motivo de la anulación", {
      reason: ["Indicá el motivo de la anulación"],
    });
  }
  return failure("No se pudo anular el movimiento. Intentá de nuevo");
}

/**
 * Voids a movement of the session doctor's own account (RF-34). The RPC is the real
 * guard (role + ownership); the role check here only avoids a pointless round trip.
 */
export async function voidMovement(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = voidMovementSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Indicá el motivo de la anulación",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");
  if (profile.role !== "odontologa") {
    return failure("No podés anular este movimiento");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("void_account_movement", {
    p_movement_id: parsed.data.movementId,
    p_reason: parsed.data.reason,
  });

  if (error) return voidFailure(error);
  return success({ id: data.id });
}

/** Maps a `correct_account_movement` RPC error to a friendly Spanish message. */
function correctFailure(error: { code?: string; message?: string }) {
  if (error.code === "42501") {
    return failure("No podés corregir este movimiento");
  }
  if (error.message?.includes("already_voided")) {
    return failure("El movimiento ya está anulado");
  }
  if (error.message?.includes("invalid_payment_method")) {
    return failure("Elegí un medio de pago", {
      payment_method: ["Elegí un medio de pago"],
    });
  }
  if (error.message?.includes("invalid_description")) {
    return failure("Ingresá el concepto", {
      description: ["Ingresá el concepto"],
    });
  }
  if (error.code === "23514") {
    return failure("El monto debe ser mayor a 0", {
      amount: ["El monto debe ser mayor a 0"],
    });
  }
  return failure("No se pudo corregir el movimiento. Intentá de nuevo");
}

/**
 * Corrects a movement of the session doctor's own account (RF-37): voids the original
 * ("Corregido") and inserts the replacement atomically inside the RPC, which is the
 * real guard (role + ownership).
 */
export async function correctMovement(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = correctMovementSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos del movimiento",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");
  if (profile.role !== "odontologa") {
    return failure("No podés corregir este movimiento");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("correct_account_movement", {
    p_movement_id: parsed.data.movementId,
    p_movement_date: parsed.data.movement_date,
    p_amount: parsed.data.amount,
    // The function forces NULL for a cargo and requires it for a pago.
    // Explicit null for a cargo: an omitted key makes PostgREST miss the function.
    p_payment_method: (parsed.data.payment_method ?? null) as PaymentMethod,
    p_description: parsed.data.description,
    p_notes: parsed.data.notes ?? "",
  });

  if (error) return correctFailure(error);
  return success({ id: data.id });
}
