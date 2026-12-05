"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useUpdateMyProfile } from "../queries";
import { updateProfileSchema, type UpdateProfileValues } from "../schemas";

const FIELDS = ["first_name", "last_name", "phone"] as const;

type Props = { email: string; defaults: UpdateProfileValues };

export function ProfileForm({ email, defaults }: Props) {
  const mutation = useUpdateMyProfile();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<UpdateProfileValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: defaults,
  });

  const onSubmit = handleSubmit(async () => {
    const result = await mutation.mutateAsync(getValues());
    if (result.ok) {
      toast.success("Perfil actualizado");
      return;
    }
    let mapped = false;
    for (const field of FIELDS) {
      const message = result.fieldErrors?.[field]?.[0];
      if (message) {
        setError(field, { message });
        mapped = true;
      }
    }
    if (!mapped) setError("root", { message: result.error });
  });

  const fieldError = (name: (typeof FIELDS)[number]) =>
    errors[name] && (
      <p className="text-sm text-destructive">{errors[name]?.message}</p>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="first_name">Nombre *</Label>
          <Input
            id="first_name"
            autoComplete="given-name"
            aria-invalid={!!errors.first_name}
            {...register("first_name")}
          />
          {fieldError("first_name")}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="last_name">Apellido *</Label>
          <Input
            id="last_name"
            autoComplete="family-name"
            aria-invalid={!!errors.last_name}
            {...register("last_name")}
          />
          {fieldError("last_name")}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" value={email} readOnly disabled />
        <p className="text-sm text-muted-foreground">
          Es tu usuario de ingreso y no se puede cambiar.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">Teléfono de contacto</Label>
        <Input
          id="phone"
          type="tel"
          autoComplete="tel"
          aria-invalid={!!errors.phone}
          {...register("phone")}
        />
        {fieldError("phone")}
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Guardando..." : "Guardar datos"}
        </Button>
      </div>
    </form>
  );
}
