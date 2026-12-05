"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { loginSchema, type LoginInput } from "./schemas";

const DEACTIVATED_MESSAGE =
  "Tu cuenta está desactivada. Contactá al administrador.";

export type LoginResult = { error: string } | undefined;

export async function signIn(input: LoginInput): Promise<LoginResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Email o contraseña incorrectos" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return {
      error:
        error.code === "user_banned"
          ? DEACTIVATED_MESSAGE
          : "Email o contraseña incorrectos",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { error: DEACTIVATED_MESSAGE };
  }

  redirect(profile.role === "administrador" ? "/usuarios" : "/agenda");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
