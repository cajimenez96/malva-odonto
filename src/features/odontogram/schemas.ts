import { z } from "zod";

import type { OdontogramData, ToothFace, ToothState } from "./types";

export const FACES: readonly ToothFace[] = [
  "top",
  "bottom",
  "left",
  "right",
  "center",
];

export const ADULT_QUADRANTS = [
  [18, 17, 16, 15, 14, 13, 12, 11],
  [21, 22, 23, 24, 25, 26, 27, 28],
  [48, 47, 46, 45, 44, 43, 42, 41],
  [31, 32, 33, 34, 35, 36, 37, 38],
] as const;

export const TEMPORARY_QUADRANTS = [
  [55, 54, 53, 52, 51],
  [61, 62, 63, 64, 65],
  [85, 84, 83, 82, 81],
  [71, 72, 73, 74, 75],
] as const;

export const VALID_FDI: ReadonlySet<string> = new Set(
  [...ADULT_QUADRANTS, ...TEMPORARY_QUADRANTS].flat().map(String),
);

const faceConditionSchema = z
  .enum(["caries", "restauracion", "sellador"])
  .nullable();

export const toothStateSchema = z.object({
  status: z.enum([
    "sano",
    "extraccion_indicada",
    "ausente",
    "conducto",
    "corona",
    "implante",
  ]),
  faces: z.object({
    top: faceConditionSchema,
    bottom: faceConditionSchema,
    left: faceConditionSchema,
    right: faceConditionSchema,
    center: faceConditionSchema,
  }),
  notes: z.string().max(500).optional(),
});

export const odontogramDataSchema = z.record(
  z.string().refine((k) => VALID_FDI.has(k), "Número de pieza inválido"),
  toothStateSchema,
);

export const patientIdSchema = z.uuid("Paciente inválido");

export function emptyTooth(): ToothState {
  return {
    status: "sano",
    faces: { top: null, bottom: null, left: null, right: null, center: null },
  };
}

export function isEmptyTooth(t: ToothState): boolean {
  return (
    t.status === "sano" && !t.notes && FACES.every((f) => t.faces[f] === null)
  );
}

/** Persisted shape: healthy teeth without marks are omitted (`{}` = all healthy). */
export function normalizeOdontogram(data: OdontogramData): OdontogramData {
  const out: OdontogramData = {};
  for (const [key, tooth] of Object.entries(data)) {
    if (!isEmptyTooth(tooth)) out[key] = tooth;
  }
  return out;
}
