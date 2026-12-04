import { z } from "zod";

/** Contract of `patients.anamnesis` (Architecture.md §5.B). */
export interface AnamnesisData {
  underMedicalCare?: boolean;
  seriousIllnessOrSurgery?: string;
  takingMedication?: boolean;
  medicationDetails?: string;
  takesAspirinFrequently?: boolean;
  isPregnant?: boolean;
  previousTreatmentProblems?: boolean;
  smokes?: boolean;
  conditions: {
    fiebreReumatica?: boolean;
    afeccionesCardiacas?: boolean;
    presionArterialAlta?: boolean;
    infeccionesReiteradas?: boolean;
    alergias?: boolean;
    asma?: boolean;
    diabetes?: boolean;
    sida?: boolean;
    hepatitis?: boolean;
    artritis?: boolean;
    ulcera?: boolean;
    problemasRenales?: boolean;
    tuberculosis?: boolean;
    enfVenereas?: boolean;
    hemofilia?: boolean;
    tumores?: boolean;
    epilepsia?: boolean;
    sinusitis?: boolean;
    hemorragia?: boolean;
    otras?: string;
  };
}

export const BOOLEAN_QUESTIONS = [
  ["underMedicalCare", "¿Está bajo atención médica habitualmente?"],
  ["takingMedication", "¿Toma medicación actualmente?"],
  ["takesAspirinFrequently", "¿Toma aspirinas frecuentemente?"],
  ["isPregnant", "¿Está embarazada?"],
  [
    "previousTreatmentProblems",
    "¿Tuvo problemas graves en tratamientos odontológicos previos?",
  ],
  ["smokes", "¿Fuma?"],
] as const;

export const CONDITIONS = [
  ["fiebreReumatica", "Fiebre reumática"],
  ["afeccionesCardiacas", "Afecciones cardíacas"],
  ["presionArterialAlta", "Presión arterial alta"],
  ["infeccionesReiteradas", "Infecciones reiteradas"],
  ["alergias", "Alergias"],
  ["asma", "Asma"],
  ["diabetes", "Diabetes"],
  ["sida", "SIDA"],
  ["hepatitis", "Hepatitis"],
  ["artritis", "Artritis"],
  ["ulcera", "Úlcera"],
  ["problemasRenales", "Problemas renales"],
  ["tuberculosis", "Tuberculosis"],
  ["enfVenereas", "Enf. venéreas"],
  ["hemofilia", "Hemofilia"],
  ["tumores", "Tumores"],
  ["epilepsia", "Epilepsia"],
  ["sinusitis", "Sinusitis"],
  ["hemorragia", "Hemorragia"],
] as const;

type BooleanKey = (typeof BOOLEAN_QUESTIONS)[number][0];
type ConditionKey = (typeof CONDITIONS)[number][0];

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : undefined));

const bool = z.boolean().optional();

const conditionsShape = Object.fromEntries(
  CONDITIONS.map(([key]) => [key, bool]),
) as Record<ConditionKey, typeof bool>;

export const anamnesisSchema = z.object({
  underMedicalCare: bool,
  seriousIllnessOrSurgery: text(500),
  takingMedication: bool,
  medicationDetails: text(500),
  takesAspirinFrequently: bool,
  isPregnant: bool,
  previousTreatmentProblems: bool,
  smokes: bool,
  conditions: z.object({ ...conditionsShape, otras: text(300) }),
});

export const anamnesisUpdateSchema = z.object({
  anamnesis: anamnesisSchema,
  general_notes: z
    .string()
    .trim()
    .max(2000, "Máximo 2000 caracteres")
    .transform((v) => (v === "" ? null : v)),
});

export type AnamnesisFormValues = z.input<typeof anamnesisUpdateSchema>;
export type AnamnesisUpdateInput = z.output<typeof anamnesisUpdateSchema>;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() !== "" ? v : undefined;

/** Defensive read of stored JSONB: `{}`, nulls, wrong types and unknown keys never throw. */
export function parseAnamnesis(raw: unknown): AnamnesisData {
  const src = isRecord(raw) ? raw : {};
  const rawConditions = isRecord(src.conditions) ? src.conditions : {};
  const out: AnamnesisData = { conditions: {} };

  for (const [key] of BOOLEAN_QUESTIONS) {
    const v = src[key];
    if (typeof v === "boolean") out[key as BooleanKey] = v;
  }
  const illness = str(src.seriousIllnessOrSurgery);
  if (illness) out.seriousIllnessOrSurgery = illness;
  const meds = str(src.medicationDetails);
  if (meds) out.medicationDetails = meds;

  for (const [key] of CONDITIONS) {
    const v = rawConditions[key];
    if (typeof v === "boolean") out.conditions[key] = v;
  }
  const otras = str(rawConditions.otras);
  if (otras) out.conditions.otras = otras;
  return out;
}
