import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Signs out with a plain form POST and a full-page redirect. A server action
 * here would make the client router re-prefetch the dashboard links after the
 * session cookie is gone, and those prefetches end up as 404s on /login.
 */
export async function POST(request: Request) {
  const loginUrl = new URL("/login", request.url);

  // Only our own pages may sign the user out.
  const origin = request.headers.get("origin");
  if (origin && origin !== loginUrl.origin) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const supabase = await createClient();
  await supabase.auth.signOut();

  return NextResponse.redirect(loginUrl, { status: 303 });
}
