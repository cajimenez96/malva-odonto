"use client";

import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

import { useResetUserPassword } from "../queries";
import { resetUserPasswordSchema, type UserListItem } from "../schemas";

const passwordOnlySchema = resetUserPasswordSchema.omit({ id: true });

export function ResetPasswordDialog({
  user,
  trigger,
}: {
  user: UserListItem;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Restablecer contraseña</DialogTitle>
          <DialogDescription>
            Asigná una contraseña temporal a {user.full_name}. Al ingresar,
            tendrá que elegir una nueva.
          </DialogDescription>
        </DialogHeader>
        <ResetPasswordForm
          // Remount so the form state is fresh every time the dialog opens.
          key={open ? "open" : "closed"}
          user={user}
          onDone={() => {
            toast.success(
              "Contraseña restablecida. Entregale la contraseña temporal al usuario: deberá cambiarla al ingresar.",
            );
            setOpen(false);
          }}
          onCancel={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordForm({
  user,
  onDone,
  onCancel,
}: {
  user: UserListItem;
  onDone: () => void;
  onCancel: () => void;
}) {
  const mutation = useResetUserPassword();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ password: string }>({
    resolver: zodResolver(passwordOnlySchema),
    defaultValues: { password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await mutation.mutateAsync({
      id: user.id,
      password: values.password,
    });
    if (result.ok) {
      onDone();
      return;
    }
    const message = result.fieldErrors?.password?.[0];
    if (message) setError("password", { message });
    else setError("root", { message: result.error });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="temporary-password">Contraseña temporal *</Label>
        <PasswordInput
          id="temporary-password"
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          {...register("password")}
        />
        {errors.password && (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        )}
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Guardando..." : "Restablecer"}
        </Button>
      </div>
    </form>
  );
}
