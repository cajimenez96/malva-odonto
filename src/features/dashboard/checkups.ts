"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import { fetchAll } from "./fetch-all";
import { checkupsInputSchema, type CheckupsDue } from "./schemas";

const MAX_DISPLAYED = 20;

type Row = {
  patient_id: string;
  last_visit_at: string;
  last_doctor_id: string;
};

/**
 * "Controles pendientes": patients whose last attended visit is at or before `cutoff` and
 * who have no future appointment, longest absent first. The odontologa sees only patients
 * last attended by her; the secretaria sees all. The doctor id comes from the session.
 */
export async function listCheckupsDue(
  input: unknown,
): Promise<ActionResult<CheckupsDue>> {
  const parsed = checkupsInputSchema.safeParse(input);
  if (!parsed.success) return failure("Fecha inválida");

  const profile = await getCurrentProfile();
  if (!profile) return failure("Sesión no válida");
  if (profile.role !== "odontologa" && profile.role !== "secretaria") {
    return failure("No tenés permiso para ver este panel");
  }

  const supabase = await createClient();
  const { data: rows, error } = await fetchAll<Row>((from, to) => {
    let query = supabase
      .from("patient_last_visits")
      .select("patient_id, last_visit_at, last_doctor_id")
      .lte("last_visit_at", parsed.data.cutoff)
      .eq("has_future_appointment", false);
    if (profile.role === "odontologa") {
      query = query.eq("last_doctor_id", profile.id);
    }
    return query
      .order("last_visit_at", { ascending: true })
      .order("patient_id")
      .range(from, to);
  });
  if (error) return failure("No se pudieron cargar los controles pendientes");

  const shown = rows.slice(0, MAX_DISPLAYED);
  if (shown.length === 0) return success({ rows: [], total: 0 });

  const [patients, doctors] = await Promise.all([
    supabase
      .from("patients")
      .select("id, first_name, last_name, phone")
      .in(
        "id",
        shown.map((r) => r.patient_id),
      ),
    supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", [...new Set(shown.map((r) => r.last_doctor_id))]),
  ]);
  if (patients.error || doctors.error) {
    return failure("No se pudieron cargar los controles pendientes");
  }

  const patientById = new Map((patients.data ?? []).map((p) => [p.id, p]));
  const doctorById = new Map((doctors.data ?? []).map((d) => [d.id, d]));
  const result = shown.flatMap((r) => {
    const patient = patientById.get(r.patient_id);
    if (!patient) return [];
    return [
      {
        patient_id: r.patient_id,
        first_name: patient.first_name,
        last_name: patient.last_name,
        phone: patient.phone,
        last_visit_at: r.last_visit_at,
        doctor_name: doctorById.get(r.last_doctor_id)?.full_name ?? "",
      },
    ];
  });

  return success({ rows: result, total: rows.length });
}
