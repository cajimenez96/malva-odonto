import "server-only";

import { createClient } from "@/lib/supabase/server";

type Guard = { ok: true; userId: string } | { ok: false; response: Response };

const noStore = { "Cache-Control": "no-store" };

/**
 * Session + role check for /api/files/* handlers. The proxy matcher skips
 * image-extension paths, so every handler must call this itself.
 */
export async function requireOdontologaForRoute(): Promise<Guard> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      response: Response.json(
        { error: "unauthorized" },
        { status: 401, headers: noStore },
      ),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "odontologa") {
    return {
      ok: false,
      response: Response.json(
        { error: "forbidden" },
        { status: 403, headers: noStore },
      ),
    };
  }
  return { ok: true, userId: user.id };
}
