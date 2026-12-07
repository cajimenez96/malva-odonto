"use server";

import { redirect } from "next/navigation";

import { failure, type ActionResult } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import {
  changePasswordSchema,
  loginSchema,
  type ChangePasswordInput,
  type LoginInput,
} from "./schemas";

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
    .select("role, is_active, must_change_password")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { error: DEACTIVATED_MESSAGE };
  }

  // A temporary password goes straight to the change page, so the URL matches what is shown.
  if (profile.must_change_password) redirect("/cambiar-contrasena");
  redirect(profile.role === "administrador" ? "/usuarios" : "/inicio");
}

/**
 * Replaces a temporary password with one the user chose. The user id comes from the
 * session; the flag is cleared with the service client only after the password changed.
 */
export async function changeTemporaryPassword(
  input: ChangePasswordInput,
): Promise<ActionResult<never>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos ingresados.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, must_change_password")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !profile.is_active) redirect("/login");

  const home = profile.role === "administrador" ? "/usuarios" : "/inicio";
  if (!profile.must_change_password) redirect(home);

  const admin = createAdminClient();
  if (!admin)
    return failure("No se pudo completar la operación. Intentá de nuevo.");

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    if (error.code === "same_password") {
      return failure("La nueva contraseña debe ser distinta de la temporal", {
        password: ["La nueva contraseña debe ser distinta de la temporal"],
      });
    }
    if (error.code === "weak_password") {
      return failure("La contraseña es demasiado débil", {
        password: ["La contraseña es demasiado débil"],
      });
    }
    return failure("No se pudo completar la operación. Intentá de nuevo.");
  }

  const cleared = await admin
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", user.id);
  if (cleared.error) {
    return failure("No se pudo completar la operación. Intentá de nuevo.");
  }

  redirect(home);
}
