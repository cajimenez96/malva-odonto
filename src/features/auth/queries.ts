import { createClient } from "@/lib/supabase/server";

/** Profile of the logged-in user, resolved from the session (never from client input). */
export async function getCurrentProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, calendar_color, role")
    .eq("id", user.id)
    .maybeSingle();

  return data;
}
