import { z } from "zod";

import type { Database } from "@/types/database.types";

const name = (label: string) =>
  z.string().trim().min(1, `Ingresá ${label}`).max(60, "Máximo 60 caracteres");

export const updateProfileSchema = z.object({
  first_name: name("el nombre"),
  last_name: name("el apellido"),
  phone: z
    .string()
    .trim()
    .max(30, "Máximo 30 caracteres")
    .regex(/^[0-9+()\s-]*$/, "Solo números, espacios y + ( ) -"),
});
export type UpdateProfileValues = z.input<typeof updateProfileSchema>;

export const updateAvatarSchema = z.object({
  /** ImageKit fileId returned by the direct upload; re-verified server-side. */
  imagekit_file_id: z.string().trim().min(1).max(100),
});
export type UpdateAvatarInput = z.input<typeof updateAvatarSchema>;

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM)");

export const workingSlotSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    start_time: time,
    end_time: time,
  })
  .refine((s) => s.start_time < s.end_time, {
    message: "El inicio debe ser anterior al fin",
    path: ["end_time"],
  });
export type WorkingSlot = z.infer<typeof workingSlotSchema>;

export const saveWorkingHoursSchema = z
  .array(workingSlotSchema)
  .max(7 * 6, "Demasiadas franjas")
  .superRefine((slots, ctx) => {
    const byDay = new Map<number, WorkingSlot[]>();
    for (const s of slots) {
      byDay.set(s.weekday, [...(byDay.get(s.weekday) ?? []), s]);
    }
    for (const daySlots of byDay.values()) {
      const sorted = [...daySlots].sort((a, b) =>
        a.start_time.localeCompare(b.start_time),
      );
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].start_time < sorted[i - 1].end_time) {
          ctx.addIssue({
            code: "custom",
            message:
              "Las franjas de un mismo día no pueden repetirse ni superponerse",
          });
          return;
        }
      }
    }
  });

export type MyProfile = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: Database["public"]["Enums"]["user_role"];
  working_hours: WorkingSlot[];
};
