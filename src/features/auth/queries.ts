import { createClient } from "@/lib/supabase/server";

/**
 * Profile of the logged-in user, resolved from the session (never from client input).
 * Null when there is no session or the account is deactivated.
 */
export async function getCurrentProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, first_name, last_name, avatar_url, calendar_color, role, is_active",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!data || !data.is_active) return null;
  return data;
}
