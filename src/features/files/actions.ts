"use server";

import { z } from "zod";
import { NotFoundError } from "@imagekit/nodejs";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { getImageKit, isImageKitConfigured } from "@/lib/imagekit";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  MAX_FILE_BYTES,
  STORAGE_NOT_CONFIGURED_MESSAGE,
  isAllowedMime,
  patientFolder,
} from "./constants";
import {
  fileIdSchema,
  registerPatientFileSchema,
  type PatientFileItem,
  type PatientFilesPayload,
} from "./schemas";

const FORBIDDEN_MESSAGE = "Solo las odontólogas pueden gestionar radiografías";

type DoctorGuard =
  { ok: true; profile: { id: string } } | { ok: false; error: string };

async function requireOdontologa(): Promise<DoctorGuard> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Sesión no válida" };
  if (profile.role !== "odontologa") {
    return { ok: false, error: FORBIDDEN_MESSAGE };
  }
  return { ok: true, profile };
}

/** Best-effort removal of an orphan upload; never throws. */
async function deleteFromImageKit(fileId: string): Promise<void> {
  try {
    await getImageKit().client.files.delete(fileId);
  } catch {
    // Already gone or unreachable: nothing else to do here.
  }
}

/** Files of a patient (newest first) plus whether storage is configured. */
export async function listPatientFiles(
  patientId: string,
): Promise<ActionResult<PatientFilesPayload>> {
  const parsedId = z.uuid().safeParse(patientId);
  if (!parsedId.success) return failure("Paciente inválido");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");
  const configured = isImageKitConfigured();
  if (profile.role !== "odontologa") {
    return success({ configured, allowed: false, files: [] });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patient_files")
    .select(
      `id, patient_id, evolution_id, file_name, mime_type, size_bytes, created_at,
       uploader:profiles!uploaded_by(full_name),
       evolution:clinical_evolutions!evolution_id(evolution_date, treatment)`,
    )
    .eq("patient_id", parsedId.data)
    .order("created_at", { ascending: false });
  if (error) return failure("No se pudieron cargar los archivos");

  return success({
    configured,
    allowed: true,
    files: (data ?? []) as unknown as PatientFileItem[],
  });
}

/**
 * Called after a successful direct upload. Never trusts client metadata: the
 * file is re-fetched from ImageKit and must exist, be private, live under the
 * patient's folder, and be an allowed type within the size limit.
 */
export async function registerPatientFile(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = registerPatientFileSchema.safeParse(input);
  if (!parsed.success) return failure("Datos del archivo inválidos");

  const auth = await requireOdontologa();
  if (!auth.ok) return failure(auth.error);
  if (!isImageKitConfigured()) return failure(STORAGE_NOT_CONFIGURED_MESSAGE);

  const p = parsed.data;
  const supabase = await createClient();

  // A file that is already registered must never be re-registered nor deleted here.
  const { data: existing } = await supabase
    .from("patient_files")
    .select("id")
    .eq("imagekit_file_id", p.imagekit_file_id)
    .limit(1);
  if (existing && existing.length > 0) {
    return failure("Ese archivo ya está registrado");
  }

  let details;
  try {
    details = await getImageKit().client.files.get(p.imagekit_file_id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return failure("No se encontró el archivo subido");
    }
    return failure("No se pudo verificar el archivo subido");
  }

  const filePath = details.filePath ?? "";
  const mime = details.mime ?? "";
  const size = details.size ?? 0;
  // A file outside this patient's folder (e.g. another user's avatar) is
  // refused without deleting it: only our own fresh upload may be discarded.
  const inPatientFolder =
    filePath.startsWith(patientFolder(p.patient_id)) &&
    !filePath.includes("..");
  if (!inPatientFolder) {
    return failure("El archivo subido no es válido");
  }
  const valid =
    details.isPrivateFile === true &&
    isAllowedMime(mime) &&
    size > 0 &&
    size <= MAX_FILE_BYTES;
  if (!valid) {
    await deleteFromImageKit(p.imagekit_file_id);
    return failure("El archivo subido no es válido y fue descartado");
  }

  if (p.evolution_id) {
    const { data: evolution } = await supabase
      .from("clinical_evolutions")
      .select("id")
      .eq("id", p.evolution_id)
      .eq("patient_id", p.patient_id)
      .maybeSingle();
    if (!evolution) {
      await deleteFromImageKit(p.imagekit_file_id);
      return failure("La evolución elegida no pertenece al paciente");
    }
  }

  const { data: row, error } = await supabase
    .from("patient_files")
    .insert({
      patient_id: p.patient_id,
      evolution_id: p.evolution_id,
      uploaded_by: auth.profile.id,
      file_name: p.file_name,
      file_path: filePath,
      imagekit_file_id: p.imagekit_file_id,
      mime_type: mime,
      size_bytes: size,
    })
    .select("id")
    .single();
  if (error || !row) {
    await deleteFromImageKit(p.imagekit_file_id);
    return failure("No se pudo guardar el archivo");
  }
  return success({ id: row.id });
}

/** ImageKit first, then the row (Architecture §6.4). A missing ImageKit file is fine. */
export async function deletePatientFile(
  id: string,
): Promise<ActionResult<null>> {
  const parsedId = fileIdSchema.safeParse(id);
  if (!parsedId.success) return failure("Archivo inválido");

  const auth = await requireOdontologa();
  if (!auth.ok) return failure(auth.error);

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("patient_files")
    .select("id, imagekit_file_id")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (!row) return failure("El archivo no existe o ya fue eliminado");

  if (!isImageKitConfigured()) return failure(STORAGE_NOT_CONFIGURED_MESSAGE);
  try {
    await getImageKit().client.files.delete(row.imagekit_file_id);
  } catch (error) {
    if (!(error instanceof NotFoundError)) {
      return failure("No se pudo eliminar el archivo del almacenamiento");
    }
  }

  const { error } = await supabase
    .from("patient_files")
    .delete()
    .eq("id", row.id);
  if (error) return failure("No se pudo eliminar el archivo");
  return success(null);
}
