import imageCompression from "browser-image-compression";

import {
  ALLOWED_EXTENSIONS,
  IMAGEKIT_UPLOAD_URL,
  INVALID_FORMAT_MESSAGE,
  MAX_FILE_BYTES,
  TOO_LARGE_MESSAGE,
  fileExtension,
  isAllowedMime,
  patientFolder,
} from "./constants";

export class UploadError extends Error {}

/** Hard client-side checks, run before anything is compressed or sent. */
export function validateFile(file: File): void {
  const extensionOk = (ALLOWED_EXTENSIONS as readonly string[]).includes(
    fileExtension(file.name),
  );
  if (!extensionOk || !isAllowedMime(file.type)) {
    throw new UploadError(INVALID_FORMAT_MESSAGE);
  }
  if (file.size > MAX_FILE_BYTES) throw new UploadError(TOO_LARGE_MESSAGE);
}

/** Images are compressed (max 1600px, quality 0.8); PDFs go through untouched. */
export async function prepareFile(file: File): Promise<File> {
  validateFile(file);
  if (file.type === "application/pdf") return file;

  const compressed = await imageCompression(file, {
    maxWidthOrHeight: 1600,
    initialQuality: 0.8,
    maxSizeMB: MAX_FILE_BYTES / (1024 * 1024),
    useWebWorker: true,
    fileType: file.type,
  });
  if (compressed.size > MAX_FILE_BYTES)
    throw new UploadError(TOO_LARGE_MESSAGE);
  return new File([compressed], file.name, { type: file.type });
}

type UploadAuth = {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
};

async function getUploadAuth(): Promise<UploadAuth> {
  const response = await fetch("/api/files/auth", { cache: "no-store" });
  if (response.status === 503) {
    throw new UploadError(
      "El almacenamiento de radiografías todavía no está configurado",
    );
  }
  if (!response.ok) {
    throw new UploadError("No se pudo autorizar la subida. Probá de nuevo.");
  }
  return (await response.json()) as UploadAuth;
}

/** Direct, private upload to ImageKit. Returns the ImageKit fileId. */
export async function uploadToImageKit(
  file: File,
  patientId: string,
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
  form.append("isPrivateFile", "true");
  form.append("useUniqueFileName", "true");
  form.append("folder", patientFolder(patientId));

  let response: Response;
  try {
    response = await fetch(IMAGEKIT_UPLOAD_URL, { method: "POST", body: form });
  } catch {
    throw new UploadError("No se pudo subir el archivo. Revisá tu conexión.");
  }
  if (!response.ok) throw new UploadError("No se pudo subir el archivo.");
  const body = (await response.json()) as { fileId?: string };
  if (!body.fileId) throw new UploadError("No se pudo subir el archivo.");
  return body.fileId;
}
