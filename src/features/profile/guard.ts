import "server-only";

import { getCurrentProfile } from "@/features/auth/queries";

const noStore = { "Cache-Control": "no-store" };

type Guard =
  { ok: true; profileId: string } | { ok: false; response: Response };

/**
 * Session check for /api/profile/* handlers: any active user (odontologa, secretaria,
 * administrador). The proxy matcher skips image paths, so handlers must call this.
 */
export async function requireActiveUserForRoute(): Promise<Guard> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return {
      ok: false,
      response: Response.json(
        { error: "unauthorized" },
        { status: 401, headers: noStore },
      ),
    };
  }
  return { ok: true, profileId: profile.id };
}
