import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

import type { Database } from "@/types/database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

// Plain anon client: the health check must not depend on a user session or
// cookies. RLS may return zero rows to anon; a successful response (no error)
// is what proves the database is reachable.
export async function GET() {
  // Opt out of prerendering (cacheComponents): hit the DB on every request.
  await connection();

  try {
    const supabase = createClient<Database>(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { error } = await supabase
      .from("profiles")
      .select("id", { head: true, count: "exact" })
      .limit(1);
    if (error) throw error;

    return Response.json({ status: "ok", timestamp: new Date().toISOString() });
  } catch {
    return Response.json(
      { status: "error", timestamp: new Date().toISOString() },
      { status: 500 },
    );
  }
}
