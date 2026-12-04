"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

import { getCurrentProfile } from "../auth/queries";
import {
  normalizeOdontogram,
  odontogramDataSchema,
  patientIdSchema,
} from "./schemas";
import type { OdontogramData, OdontogramPayload } from "./types";

export async function getOdontogram(
  patientId: string,
): Promise<ActionResult<OdontogramPayload>> {
  const id = patientIdSchema.safeParse(patientId);
  if (!id.success) return failure("Paciente inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("odontograms")
    .select("teeth_data, updated_at, updater:profiles!updated_by(full_name)")
    .eq("patient_id", id.data)
    .maybeSingle();

  if (error) return failure("No se pudo cargar el odontograma");
  if (!data) {
    return success({ teethData: {}, updatedAt: null, updatedByName: null });
  }

  const parsed = odontogramDataSchema.safeParse(data.teeth_data);
  if (!parsed.success) {
    return failure("El odontograma guardado tiene un formato inválido");
  }
  const updater = data.updater as unknown as { full_name: string } | null;
  return success({
    teethData: parsed.data as OdontogramData,
    updatedAt: data.updated_at,
    updatedByName: updater?.full_name ?? null,
  });
}

export async function saveOdontogram(
  patientId: string,
  teethData: OdontogramData,
): Promise<ActionResult<OdontogramPayload>> {
  const id = patientIdSchema.safeParse(patientId);
  if (!id.success) return failure("Paciente inválido");

  const parsed = odontogramDataSchema.safeParse(teethData);
  if (!parsed.success) {
    return failure("El odontograma contiene datos inválidos");
  }

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");
  if (profile.role !== "odontologa") {
    return failure("Solo las odontólogas pueden modificar el odontograma");
  }

  const normalized = normalizeOdontogram(parsed.data as OdontogramData);
  const updatedAt = new Date().toISOString();

  const supabase = await createClient();
  const { error } = await supabase.from("odontograms").upsert(
    {
      patient_id: id.data,
      teeth_data: normalized as unknown as NonNullable<Json>,
      updated_by: profile.id,
      updated_at: updatedAt,
    },
    { onConflict: "patient_id" },
  );

  if (error) {
    if (error.code === "23503") return failure("Paciente no encontrado");
    return failure("No se pudo guardar el odontograma");
  }

  return success({
    teethData: normalized,
    updatedAt,
    updatedByName: profile.full_name,
  });
}
