import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database.types";

import type { AccountDoctor } from "./schemas";

/**
 * Doctors that own an account: every odontologa, in a stable order (name, then id).
 * Not filtered by `is_active` so the history of a deactivated doctor stays visible.
 */
export async function listAccountDoctors(
  supabase: SupabaseClient<Database>,
): Promise<{ data: AccountDoctor[]; error: boolean }> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, calendar_color")
    .eq("role", "odontologa")
    .order("full_name", { ascending: true })
    .order("id", { ascending: true });
  return { data: data ?? [], error: Boolean(error) };
}
