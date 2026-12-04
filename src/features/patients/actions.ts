"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import {
  patientSearchSchema,
  quickPatientSchema,
  type CreatedPatient,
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

  const { data: balances, error: balanceError } = await supabase
    .from("patient_balances")
    .select("patient_id, balance")
    .in(
      "patient_id",
      patients.map((p) => p.id),
    );
  if (balanceError) return failure("No se pudieron cargar los saldos");

  const balanceById = new Map(
    (balances ?? []).map((b) => [b.patient_id, Number(b.balance ?? 0)]),
  );

  return success(
    patients.map((p) => ({ ...p, balance: balanceById.get(p.id) ?? 0 })),
  );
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
