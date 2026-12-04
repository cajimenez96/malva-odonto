import "server-only";

import ImageKit from "@imagekit/nodejs";

const REQUIRED_ENV = [
  "IMAGEKIT_PUBLIC_KEY",
  "IMAGEKIT_PRIVATE_KEY",
  "IMAGEKIT_URL_ENDPOINT",
] as const;

export interface ImageKitServer {
  client: ImageKit;
  publicKey: string;
  urlEndpoint: string;
}

let cached: ImageKitServer | undefined;

/** True when all ImageKit env vars are present (never throws). */
export function isImageKitConfigured(): boolean {
  return REQUIRED_ENV.every((name) => Boolean(process.env[name]));
}

/**
 * Lazy ImageKit accessor. Env vars are read at call time (never at import or
 * build time), so the app builds and runs without ImageKit credentials.
 */
export function getImageKit(): ImageKitServer {
  if (cached) return cached;

  const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `ImageKit is not configured. Missing environment variables: ${missing.join(", ")}`,
    );
  }

  cached = {
    client: new ImageKit({ privateKey: process.env.IMAGEKIT_PRIVATE_KEY! }),
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!,
  };
  return cached;
}
