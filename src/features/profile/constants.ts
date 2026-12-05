/** Shared (client + server) rules for profile avatars. Avatars are public: they are not clinical data. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const AVATAR_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

export const AVATAR_INVALID_FORMAT_MESSAGE =
  "Formato no permitido. Usá JPG, PNG o WebP.";
export const AVATAR_TOO_LARGE_MESSAGE = "La foto supera los 2 MB.";
export const AVATAR_STORAGE_NOT_CONFIGURED_MESSAGE =
  "El almacenamiento de fotos todavía no está configurado";

export function avatarFolder(profileId: string): string {
  return `/malva/avatars/${profileId}/`;
}

export function isAvatarMime(mime: string | undefined): boolean {
  return (AVATAR_MIME_TYPES as readonly string[]).includes(mime ?? "");
}

export const WEEKDAYS = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
] as const;
