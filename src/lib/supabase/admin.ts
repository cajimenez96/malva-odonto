import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database.types";

/** True when the service-role key and project URL are available on the server. */
export function isAdminConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
}

/**
 * Supabase client with the service-role key: bypasses RLS. Server-only (the key
 * is never NEXT_PUBLIC). Only use it after verifying the caller is an
 * administrador. Returns null when the key is not configured.
 */
export function createAdminClient(): SupabaseClient<Database> | null {
  if (!isAdminConfigured()) return null;

  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
