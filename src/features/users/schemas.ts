import { z } from "zod";

/** Roles an administrador may assign. Administrators themselves are provisioned manually. */
export const ASSIGNABLE_ROLES = ["odontologa", "secretaria"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const ROLE_LABELS = {
  odontologa: "Odontóloga",
  secretaria: "Secretaria",
  administrador: "Administrador",
} as const;

const firstName = z
  .string()
  .trim()
  .min(1, "Ingresá el nombre")
  .max(60, "Máximo 60 caracteres");

const lastName = z
  .string()
  .trim()
  .min(1, "Ingresá el apellido")
  .max(60, "Máximo 60 caracteres");

const role = z.enum(ASSIGNABLE_ROLES, { error: "Elegí un rol" });

/** Password rules shared by user creation, admin reset and the forced password change. */
export const passwordSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "Máximo 72 caracteres");

export const createUserSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Ingresá un email válido"))
    .pipe(z.string().max(254)),
  password: passwordSchema,
  first_name: firstName,
  last_name: lastName,
  role,
});

export const updateUserSchema = z.object({
  id: z.uuid("Usuario inválido"),
  first_name: firstName,
  last_name: lastName,
  role,
});

export const resetUserPasswordSchema = z.object({
  id: z.uuid("Usuario inválido"),
  password: passwordSchema,
});

export const setUserActiveSchema = z.object({
  id: z.uuid("Usuario inválido"),
  is_active: z.boolean(),
});

/** Raw form values (strings as typed). */
export type CreateUserFormValues = z.input<typeof createUserSchema>;
export type UpdateUserFormValues = Pick<
  z.input<typeof updateUserSchema>,
  "first_name" | "last_name" | "role"
>;

export type ResetUserPasswordValues = z.input<typeof resetUserPasswordSchema>;

export type UserListItem = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: keyof typeof ROLE_LABELS;
  is_active: boolean;
  calendar_color: string;
};
