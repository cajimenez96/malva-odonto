import { z } from "zod";

/** Roles an administrador may assign. Administrators themselves are provisioned manually. */
export const ASSIGNABLE_ROLES = ["odontologa", "secretaria"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const ROLE_LABELS = {
  odontologa: "Odontóloga",
  secretaria: "Secretaria",
  administrador: "Administrador",
} as const;

const fullName = z
  .string()
  .trim()
  .min(1, "Ingresá el nombre completo")
  .max(120, "Máximo 120 caracteres");

const role = z.enum(ASSIGNABLE_ROLES, { error: "Elegí un rol" });

export const createUserSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Ingresá un email válido"))
    .pipe(z.string().max(254)),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(72, "Máximo 72 caracteres"),
  full_name: fullName,
  role,
});

export const updateUserSchema = z.object({
  id: z.uuid("Usuario inválido"),
  full_name: fullName,
  role,
});

export const setUserActiveSchema = z.object({
  id: z.uuid("Usuario inválido"),
  is_active: z.boolean(),
});

/** Raw form values (strings as typed). */
export type CreateUserFormValues = z.input<typeof createUserSchema>;
export type UpdateUserFormValues = Pick<
  z.input<typeof updateUserSchema>,
  "full_name" | "role"
>;

export type UserListItem = {
  id: string;
  email: string;
  full_name: string;
  role: keyof typeof ROLE_LABELS;
  is_active: boolean;
  calendar_color: string;
};
