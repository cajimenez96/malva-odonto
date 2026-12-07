"use server";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";

import { getCurrentProfile } from "../auth/queries";
import {
  createUserSchema,
  resetUserPasswordSchema,
  setUserActiveSchema,
  updateUserSchema,
  type CreateUserFormValues,
  type ResetUserPasswordValues,
  type UpdateUserFormValues,
  type UserListItem,
} from "./schemas";

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

const NOT_CONFIGURED = "La gestión de usuarios no está configurada.";
const NOT_ALLOWED = "No tenés permiso para gestionar usuarios.";
const GENERIC = "No se pudo completar la operación. Intentá de nuevo.";
// ~100 years: Supabase has no "ban forever", only a duration.
const BAN_FOREVER = "876000h";
// Distinct calendar colors handed out in order to new users.
const COLOR_PALETTE = ["#0ea5e9", "#a855f7", "#10b981", "#f43f5e", "#f59e0b"];

/** Verifies on the server that the caller is an active administrador; returns the service client. */
async function requireAdmin(): Promise<
  | { denied: ActionResult<never> }
  | { denied?: undefined; admin: AdminClient; caller: { id: string } }
> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "administrador") {
    return { denied: failure(NOT_ALLOWED) };
  }
  const admin = createAdminClient();
  if (!admin) return { denied: failure(NOT_CONFIGURED) };
  return { admin, caller: profile };
}

export async function listUsers(): Promise<ActionResult<UserListItem[]>> {
  const guard = await requireAdmin();
  if (guard.denied) return guard.denied;
  const { admin } = guard;

  const [profilesRes, authRes] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, first_name, last_name, full_name, role, is_active, calendar_color",
      )
      .order("full_name", { ascending: true }),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);
  if (profilesRes.error || authRes.error) {
    return failure("No se pudo cargar el listado de usuarios.");
  }

  const emails = new Map(authRes.data.users.map((u) => [u.id, u.email ?? ""]));
  return success(
    (profilesRes.data ?? []).map((p) => ({
      ...p,
      email: emails.get(p.id) ?? "",
    })),
  );
}

export async function createUser(
  input: CreateUserFormValues,
): Promise<ActionResult<UserListItem>> {
  const guard = await requireAdmin();
  if (guard.denied) return guard.denied;
  const { admin } = guard;

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos ingresados.",
      parsed.error.flatten().fieldErrors,
    );
  }
  const { email, password, first_name, last_name, role } = parsed.data;

  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name, last_name },
  });
  if (created.error || !created.data.user) {
    if (created.error?.code === "email_exists") {
      return failure("Ya existe un usuario con ese email.", {
        email: ["Ya existe un usuario con ese email"],
      });
    }
    if (created.error?.code === "weak_password") {
      return failure("La contraseña es demasiado débil.", {
        password: ["La contraseña es demasiado débil"],
      });
    }
    return failure(GENERIC);
  }

  const userId = created.data.user.id;
  const { count } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true });
  const calendar_color = COLOR_PALETTE[(count ?? 0) % COLOR_PALETTE.length];

  const profile = await admin
    .from("profiles")
    .insert({
      id: userId,
      first_name,
      last_name,
      role,
      calendar_color,
      must_change_password: true,
    })
    .select(
      "id, first_name, last_name, full_name, role, is_active, calendar_color",
    )
    .single();
  if (profile.error) {
    // Do not leave a login without profile behind.
    await admin.auth.admin.deleteUser(userId);
    return failure(GENERIC);
  }

  return success({ ...profile.data, email });
}

/** Loads the target profile and refuses administrators (they are managed outside the app). */
async function loadManageableTarget(admin: AdminClient, id: string) {
  const { data } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", id)
    .maybeSingle();
  if (!data) return { denied: failure("El usuario no existe.") };
  if (data.role === "administrador") {
    return { denied: failure("No se puede modificar a un administrador.") };
  }
  return { denied: undefined };
}

export async function updateUser(
  id: string,
  input: UpdateUserFormValues,
): Promise<ActionResult<{ id: string }>> {
  const guard = await requireAdmin();
  if (guard.denied) return guard.denied;
  const { admin } = guard;

  const parsed = updateUserSchema.safeParse({ id, ...input });
  if (!parsed.success) {
    return failure(
      "Revisá los datos ingresados.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const loaded = await loadManageableTarget(admin, parsed.data.id);
  if (loaded.denied) return loaded.denied;

  const { error } = await admin
    .from("profiles")
    .update({
      first_name: parsed.data.first_name,
      last_name: parsed.data.last_name,
      role: parsed.data.role,
    })
    .eq("id", parsed.data.id);
  if (error) return failure(GENERIC);

  return success({ id: parsed.data.id });
}

export async function setUserActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult<{ id: string; is_active: boolean }>> {
  const guard = await requireAdmin();
  if (guard.denied) return guard.denied;
  const { admin, caller } = guard;

  const parsed = setUserActiveSchema.safeParse({ id, is_active: isActive });
  if (!parsed.success) return failure("Usuario inválido.");
  if (parsed.data.id === caller.id) {
    return failure("No podés desactivar tu propia cuenta.");
  }

  const loaded = await loadManageableTarget(admin, parsed.data.id);
  if (loaded.denied) return loaded.denied;

  const { error } = await admin
    .from("profiles")
    .update({ is_active: parsed.data.is_active })
    .eq("id", parsed.data.id);
  if (error) return failure(GENERIC);

  // Also ban/unban the login so a deactivated user cannot sign in or refresh a session.
  const ban = await admin.auth.admin.updateUserById(parsed.data.id, {
    ban_duration: parsed.data.is_active ? "none" : BAN_FOREVER,
  });
  if (ban.error) {
    await admin
      .from("profiles")
      .update({ is_active: !parsed.data.is_active })
      .eq("id", parsed.data.id);
    return failure(GENERIC);
  }

  return success({ id: parsed.data.id, is_active: parsed.data.is_active });
}

/** Sets a temporary password and forces the user to replace it on next login. */
export async function resetUserPassword(
  input: ResetUserPasswordValues,
): Promise<ActionResult<{ id: string }>> {
  const guard = await requireAdmin();
  if (guard.denied) return guard.denied;
  const { admin } = guard;

  const parsed = resetUserPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos ingresados.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const loaded = await loadManageableTarget(admin, parsed.data.id);
  if (loaded.denied) return loaded.denied;

  // Flag first: if the password update then fails, the user is merely asked to change
  // their (unchanged) password; the reverse order could leave a temporary password unflagged.
  const flag = await admin
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", parsed.data.id);
  if (flag.error) return failure(GENERIC);

  const updated = await admin.auth.admin.updateUserById(parsed.data.id, {
    password: parsed.data.password,
  });
  if (updated.error) {
    if (updated.error.code === "weak_password") {
      return failure("La contraseña es demasiado débil.", {
        password: ["La contraseña es demasiado débil"],
      });
    }
    return failure(GENERIC);
  }

  return success({ id: parsed.data.id });
}
