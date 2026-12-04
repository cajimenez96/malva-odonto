/** Shared (client + server) rules for patient files (RX). */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const SIGNED_URL_TTL_SECONDS = 15 * 60;
export const IMAGEKIT_UPLOAD_URL =
  "https://upload.imagekit.io/api/v1/files/upload";

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
export const ALLOWED_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "pdf",
] as const;

export const STORAGE_NOT_CONFIGURED_MESSAGE =
  "El almacenamiento de radiografías todavía no está configurado";
export const INVALID_FORMAT_MESSAGE =
  "Formato no permitido. Usá JPG, PNG, WebP o PDF.";
export const TOO_LARGE_MESSAGE = "El archivo supera los 5 MB.";

export function patientFolder(patientId: string): string {
  return `/malva/patients/${patientId}/`;
}

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function isAllowedMime(mime: string | undefined): boolean {
  return (ALLOWED_MIME_TYPES as readonly string[]).includes(mime ?? "");
}
