"use server";

import { z } from "zod";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  addChargeSchema,
  patientIdSchema,
  registerPaymentSchema,
  type AccountPayload,
  type MovementItem,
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
    return failure("No tenés permiso para registrar movimientos");
  }
  return failure("No se pudo registrar el movimiento. Intentá de nuevo");
}

/** Account summary (from `patient_balances`; no row = zeros) and movements, newest first. */
export async function getAccount(
  patientId: string,
): Promise<ActionResult<AccountPayload>> {
  const parsedId = patientIdSchema.safeParse(patientId);
  if (!parsedId.success) return failure("Paciente inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const [balanceRes, movementsRes] = await Promise.all([
    supabase
      .from("patient_balances")
      .select("total_charges, total_payments, balance")
      .eq("patient_id", parsedId.data)
      .maybeSingle(),
    supabase
      .from("account_movements")
      .select(
        `id, movement_date, type, amount, payment_method, description,
         evolution_id, created_at,
         registered_by:profiles!registered_by(id, full_name)`,
      )
      .eq("patient_id", parsedId.data)
      .order("movement_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (balanceRes.error || movementsRes.error) {
    return failure("No se pudo cargar la cuenta corriente");
  }

  const movements = (movementsRes.data ?? []).map((m) => ({
    ...m,
    amount: Number(m.amount),
  })) as unknown as MovementItem[];

  return success({
    currentUser: { id: profile.id, full_name: profile.full_name },
    summary: {
      totalCharges: Number(balanceRes.data?.total_charges ?? 0),
      totalPayments: Number(balanceRes.data?.total_payments ?? 0),
      balance: Number(balanceRes.data?.balance ?? 0),
    },
    movements,
  });
}

/** Registers a "pago"; `registered_by` is the session user. */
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
  const { data, error } = await supabase
    .from("account_movements")
    .insert({
      ...parsed.data,
      type: "pago",
      registered_by: profile.id,
    })
    .select("id")
    .single();

  if (error) return insertFailure(error);
  return success({ id: data.id });
}

/** Adds a manual "cargo" (no payment method); `registered_by` is the session user. */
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("account_movements")
    .insert({
      ...parsed.data,
      type: "cargo",
      payment_method: null,
      registered_by: profile.id,
    })
    .select("id")
    .single();

  if (error) return insertFailure(error);
  return success({ id: data.id });
}
