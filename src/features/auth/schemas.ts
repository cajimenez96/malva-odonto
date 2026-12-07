import { z } from "zod";

import { passwordSchema } from "../users/schemas";

export const loginSchema = z.object({
  email: z.email("Ingresá un email válido"),
  password: z.string().min(1, "Ingresá tu contraseña"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    password: passwordSchema,
    confirm: z.string().min(1, "Confirmá la contraseña"),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Las contraseñas no coinciden",
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
