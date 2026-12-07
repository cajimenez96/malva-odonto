"use server";

import { z } from "zod";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  createEvolutionSchema,
  evolutionIdSchema,
  patientIdSchema,
  updateEvolutionSchema,
  type CreatedEvolution,
  type EvolutionItem,
  type EvolutionsPayload,
} from "./schemas";

const FORBIDDEN_MESSAGE = "No tenés permiso para modificar esta evolución";

/** Evolutions of a patient, newest first, with doctor info and the linked charge amount. */
export async function listEvolutions(
  patientId: string,
): Promise<ActionResult<EvolutionsPayload>> {
  const parsedId = patientIdSchema.safeParse(patientId);
  if (!parsedId.success) return failure("Paciente inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_evolutions")
    .select(
      `id, patient_id, doctor_id, evolution_date, tooth_number, lesion_location,
       treatment, rx_notes, observations, created_at,
       doctor:profiles!doctor_id(id, full_name, calendar_color),
       movements:account_movements!evolution_id(amount, type, voided_at)`,
    )
    .eq("patient_id", parsedId.data)
    .order("evolution_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) return failure("No se pudieron cargar las evoluciones");

  const evolutions = (data ?? []).map((row) => {
    const { movements, ...rest } = row;
    const charges = (movements ?? []).filter(
      (m) => m.type === "cargo" && !m.voided_at,
    );
    const fee = charges.length
      ? charges.reduce((sum, m) => sum + Number(m.amount), 0)
      : null;
    return { ...rest, fee } as unknown as EvolutionItem;
  });

  return success({ currentUserId: profile.id, evolutions });
}

/**
 * Creates the evolution (and its "cargo" when a fee is given) atomically through the
 * `create_evolution_with_charge` RPC. `doctor_id` / `registered_by` are `auth.uid()` in SQL.
 */
export async function createEvolution(
  input: unknown,
): Promise<ActionResult<CreatedEvolution>> {
  const parsed = createEvolutionSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos de la evolución",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const p = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_evolution_with_charge", {
    p_patient_id: p.patient_id,
    p_evolution_date: p.evolution_date,
    // The generated types do not model nullable RPC args; SQL accepts NULL.
    p_tooth_number: p.tooth_number as string,
    p_lesion_location: p.lesion_location as string,
    p_treatment: p.treatment,
    p_rx_notes: p.rx_notes as string,
    p_observations: p.observations as string,
    p_fee: p.fee as number,
    p_appointment_id: (p.appointment_id ?? null) as string,
  });

  if (error) {
    if (error.code === "42501") {
      return failure("No tenés permiso para registrar evoluciones");
    }
    if (error.code === "23503") {
      return failure("El paciente seleccionado no existe");
    }
    if (error.message === "appointment_mismatch") {
      return failure("El turno no corresponde a este paciente o a tu agenda");
    }
    if (error.code === "23505") {
      return failure("Este turno ya tiene una atención registrada");
    }
    if (error.code === "23514") {
      return failure("El arancel debe ser mayor a 0", {
        fee: ["El arancel debe ser mayor a 0"],
      });
    }
    return failure("No se pudo registrar la evolución. Intentá de nuevo");
  }

  return success({ id: data.id, fee: p.fee });
}

/** Updates the clinical fields only; the charge is never touched. Ownership: RLS + 0-rows check. */
export async function updateEvolution(
  id: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsedId = evolutionIdSchema.safeParse(id);
  if (!parsedId.success) return failure("Evolución inválida");

  const parsed = updateEvolutionSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos de la evolución",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_evolutions")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", parsedId.data)
    .select("id");

  if (error) {
    if (error.code === "42501") return failure(FORBIDDEN_MESSAGE);
    return failure("No se pudo actualizar la evolución. Intentá de nuevo");
  }
  if (!data || data.length === 0) return failure(FORBIDDEN_MESSAGE);

  return success({ id: data[0].id });
}

/** Deletes an evolution. The linked charge stays (FK sets account_movements.evolution_id NULL). */
export async function deleteEvolution(
  id: string,
): Promise<ActionResult<{ id: string }>> {
  const parsedId = evolutionIdSchema.safeParse(id);
  if (!parsedId.success) return failure("Evolución inválida");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_evolutions")
    .delete()
    .eq("id", parsedId.data)
    .select("id");

  if (error) {
    if (error.code === "42501") return failure(FORBIDDEN_MESSAGE);
    return failure("No se pudo eliminar la evolución. Intentá de nuevo");
  }
  if (!data || data.length === 0) return failure(FORBIDDEN_MESSAGE);

  return success({ id: data[0].id });
}
