import { z } from "zod";

export const fileIdSchema = z.uuid("Archivo inválido");

export const registerPatientFileSchema = z.object({
  patient_id: z.uuid("Paciente inválido"),
  evolution_id: z.uuid("Evolución inválida").nullable(),
  /** ImageKit fileId returned by the direct upload; re-verified server-side. */
  imagekit_file_id: z.string().trim().min(1).max(100),
  file_name: z.string().trim().min(1).max(200),
});
export type RegisterPatientFileInput = z.input<
  typeof registerPatientFileSchema
>;

export type PatientFileItem = {
  id: string;
  patient_id: string;
  evolution_id: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  uploader: { full_name: string } | null;
  evolution: { evolution_date: string; treatment: string } | null;
};

export type PatientFilesPayload = {
  /** False while the ImageKit credentials are missing. */
  configured: boolean;
  /** False when the user is not an odontologa (files are doctors-only). */
  allowed: boolean;
  files: PatientFileItem[];
};
