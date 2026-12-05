"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

import { listAccountDoctors } from "../billing/doctors";
import {
  anamnesisUpdateSchema,
  parseAnamnesis,
  type AnamnesisFormValues,
} from "./anamnesis";
import { deriveMedicalAlerts } from "./medical-alerts";
import {
  patientIdSchema,
  patientSearchSchema,
  patientUpdateSchema,
  quickPatientSchema,
  type CreatedPatient,
  type DoctorBalance,
  type PatientDetail,
  type PatientFormValues,
  type PatientListItem,
  type QuickPatientFormValues,
} from "./schemas";

const LIST_LIMIT = 50;

/** Removes characters that break PostgREST `.or()` syntax or act as LIKE wildcards. */
function sanitizeSearch(raw: string): string {
  return raw
    .replace(/[,()*%\\_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function listPatients(
  search: string,
): Promise<ActionResult<PatientListItem[]>> {
  const parsedSearch = patientSearchSchema.safeParse(search);
  if (!parsedSearch.success) return failure("Búsqueda inválida");

  const term = sanitizeSearch(parsedSearch.data);
  const supabase = await createClient();

  let query = supabase
    .from("patients")
    .select("id, last_name, first_name, phone, dni, health_insurance")
    .order("last_name", { ascending: true })
    .order("first_name", { ascending: true })
    .limit(LIST_LIMIT);

  if (term) {
    const pattern = `%${term}%`;
    query = query.or(
      `last_name.ilike.${pattern},first_name.ilike.${pattern},dni.ilike.${pattern}`,
    );
  }

  const { data: patients, error } = await query;
  if (error) return failure("No se pudo cargar el listado de pacientes");
  if (!patients || patients.length === 0) return success([]);

  const balancesById = await loadDoctorBalances(
    supabase,
    patients.map((p) => p.id),
  );
  if (!balancesById) return failure("No se pudieron cargar los saldos");

  return success(
    patients.map((p) => ({ ...p, balances: balancesById.get(p.id) ?? [] })),
  );
}

/** Non-zero balances per patient, one entry per doctor; null when a query fails. */
async function loadDoctorBalances(
  supabase: Awaited<ReturnType<typeof createClient>>,
  patientIds: string[],
): Promise<Map<string, DoctorBalance[]> | null> {
  const [doctorsRes, balancesRes] = await Promise.all([
    listAccountDoctors(supabase),
    supabase
      .from("patient_balances")
      .select("patient_id, doctor_id, balance")
      .in("patient_id", patientIds),
  ]);
  if (doctorsRes.error || balancesRes.error) return null;

  const result = new Map<string, DoctorBalance[]>();
  // Doctors are already sorted, so each patient's badges come out in a stable order.
  for (const doctor of doctorsRes.data) {
    for (const row of balancesRes.data ?? []) {
      const balance = Number(row.balance ?? 0);
      if (row.doctor_id !== doctor.id || balance === 0) continue;
      const list = result.get(row.patient_id) ?? [];
      list.push({ doctor, balance });
      result.set(row.patient_id, list);
    }
  }
  return result;
}

export async function createPatient(
  input: QuickPatientFormValues,
): Promise<ActionResult<CreatedPatient>> {
  const parsed = quickPatientSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los campos marcados",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .insert(parsed.data)
    .select("id, last_name, first_name, phone, dni")
    .single();

  if (error) {
    if (error.code === "23505") {
      return failure("Ya existe un paciente con este DNI", {
        dni: ["Ya existe un paciente con este DNI"],
      });
    }
    return failure("No se pudo crear el paciente. Intentá nuevamente.");
  }

  return success(data);
}

const DETAIL_COLUMNS =
  "id, last_name, first_name, phone, alt_phone, dni, birth_date, address, city, health_insurance, health_insurance_number, medical_alerts, anamnesis, general_notes";

/** Returns null when the id is invalid or the patient does not exist. */
export async function fetchPatientDetail(
  id: string,
): Promise<ActionResult<PatientDetail | null>> {
  if (!patientIdSchema.safeParse(id).success) return success(null);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) return failure("No se pudo cargar el paciente");
  if (!data) return success(null);

  const balancesById = await loadDoctorBalances(supabase, [id]);
  if (!balancesById) return failure("No se pudo cargar el saldo");

  return success({
    ...data,
    anamnesis: parseAnamnesis(data.anamnesis),
    balances: balancesById.get(id) ?? [],
  });
}

export async function getPatient(
  id: string,
): Promise<ActionResult<PatientDetail | null>> {
  return fetchPatientDetail(id);
}

export async function updatePatient(
  id: string,
  input: PatientFormValues,
): Promise<ActionResult<PatientDetail>> {
  if (!patientIdSchema.safeParse(id).success) {
    return failure("Paciente no encontrado");
  }
  const parsed = patientUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los campos marcados",
      parsed.error.flatten().fieldErrors as Record<string, string[]>,
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return failure("Ya existe un paciente con este DNI", {
        dni: ["Ya existe un paciente con este DNI"],
      });
    }
    return failure("No se pudieron guardar los datos. Intentá nuevamente.");
  }
  if (!data) return failure("Paciente no encontrado");

  const detail = await fetchPatientDetail(id);
  if (!detail.ok) return failure(detail.error);
  if (!detail.data) return failure("Paciente no encontrado");
  return success(detail.data);
}

export async function updateAnamnesis(
  patientId: string,
  input: AnamnesisFormValues,
): Promise<ActionResult<PatientDetail>> {
  if (!patientIdSchema.safeParse(patientId).success) {
    return failure("Paciente no encontrado");
  }
  const parsed = anamnesisUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return failure("Revisá los campos marcados");
  }

  const anamnesis = parseAnamnesis(parsed.data.anamnesis);
  // "¿Cuál?" only makes sense when the patient takes medication.
  if (anamnesis.takingMedication !== true) delete anamnesis.medicationDetails;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .update({
      anamnesis: anamnesis as unknown as NonNullable<Json>,
      medical_alerts: deriveMedicalAlerts(anamnesis),
      general_notes: parsed.data.general_notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", patientId)
    .select("id")
    .maybeSingle();

  if (error) {
    return failure(
      "No se pudo guardar la historia clínica. Intentá nuevamente.",
    );
  }
  if (!data) return failure("Paciente no encontrado");

  const detail = await fetchPatientDetail(patientId);
  if (!detail.ok) return failure(detail.error);
  if (!detail.data) return failure("Paciente no encontrado");
  return success(detail.data);
}
