import imageCompression from "browser-image-compression";

import { IMAGEKIT_UPLOAD_URL, fileExtension } from "@/features/files/constants";

import {
  AVATAR_EXTENSIONS,
  AVATAR_INVALID_FORMAT_MESSAGE,
  AVATAR_MAX_BYTES,
  AVATAR_STORAGE_NOT_CONFIGURED_MESSAGE,
  AVATAR_TOO_LARGE_MESSAGE,
  avatarFolder,
  isAvatarMime,
} from "./constants";

export class AvatarUploadError extends Error {}

/** Hard client-side checks, run before anything is compressed or sent. */
export function validateAvatar(file: File): void {
  const extensionOk = (AVATAR_EXTENSIONS as readonly string[]).includes(
    fileExtension(file.name),
  );
  if (!extensionOk || !isAvatarMime(file.type)) {
    throw new AvatarUploadError(AVATAR_INVALID_FORMAT_MESSAGE);
  }
  if (file.size > AVATAR_MAX_BYTES) {
    throw new AvatarUploadError(AVATAR_TOO_LARGE_MESSAGE);
  }
}

/** Avatars are shown tiny: compress hard (max 512px). */
export async function prepareAvatar(file: File): Promise<File> {
  validateAvatar(file);
  const compressed = await imageCompression(file, {
    maxWidthOrHeight: 512,
    initialQuality: 0.8,
    maxSizeMB: AVATAR_MAX_BYTES / (1024 * 1024),
    useWebWorker: true,
    fileType: file.type,
  });
  if (compressed.size > AVATAR_MAX_BYTES) {
    throw new AvatarUploadError(AVATAR_TOO_LARGE_MESSAGE);
  }
  return new File([compressed], file.name, { type: file.type });
}

type UploadAuth = {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
};

async function getUploadAuth(): Promise<UploadAuth> {
  const response = await fetch("/api/profile/avatar-auth", {
    cache: "no-store",
  });
  if (response.status === 503) {
    throw new AvatarUploadError(AVATAR_STORAGE_NOT_CONFIGURED_MESSAGE);
  }
  if (!response.ok) {
    throw new AvatarUploadError(
      "No se pudo autorizar la subida. Probá de nuevo.",
    );
  }
  return (await response.json()) as UploadAuth;
}

/** Direct, public upload to ImageKit. Returns the ImageKit fileId. */
export async function uploadAvatarToImageKit(
  file: File,
  profileId: string,
): Promise<string> {
  const auth = await getUploadAuth();
  const uniqueName = `${crypto.randomUUID()}.${fileExtension(file.name)}`;

  const form = new FormData();
  form.append("file", file);
  form.append("fileName", uniqueName);
  form.append("publicKey", auth.publicKey);
  form.append("signature", auth.signature);
  form.append("expire", String(auth.expire));
  form.append("token", auth.token);
  form.append("isPrivateFile", "false");
  form.append("useUniqueFileName", "true");
  form.append("folder", avatarFolder(profileId));

  let response: Response;
  try {
    response = await fetch(IMAGEKIT_UPLOAD_URL, { method: "POST", body: form });
  } catch {
    throw new AvatarUploadError(
      "No se pudo subir la foto. Revisá tu conexión.",
    );
  }
  if (!response.ok) throw new AvatarUploadError("No se pudo subir la foto.");
  const body = (await response.json()) as { fileId?: string };
  if (!body.fileId) throw new AvatarUploadError("No se pudo subir la foto.");
  return body.fileId;
}
