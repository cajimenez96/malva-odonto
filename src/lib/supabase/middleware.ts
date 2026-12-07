import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/types/database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

/**
 * Refreshes the Supabase session and returns the response (carrying any
 * refreshed auth cookies) together with the current user. Route protection
 * is NOT done here; the caller decides what to do with `user` and `role`
 * (both null for anonymous or deactivated accounts).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user)
    return { response, user: null, role: null, mustChangePassword: false };

  // Deactivated (or profile-less) accounts cannot use the app, even with a
  // still-valid token: end the session and treat the request as anonymous.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, must_change_password")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { response, user: null, role: null, mustChangePassword: false };
  }

  return {
    response,
    user,
    role: profile.role,
    mustChangePassword: profile.must_change_password,
  };
}
