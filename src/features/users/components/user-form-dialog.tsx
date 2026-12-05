"use client";

import { useState, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useCreateUser, useUpdateUser } from "../queries";
import {
  ASSIGNABLE_ROLES,
  ROLE_LABELS,
  createUserSchema,
  updateUserSchema,
  type CreateUserFormValues,
  type UserListItem,
} from "../schemas";

type Props = {
  /** Edit mode when a user is given; create mode otherwise. */
  user?: UserListItem;
  trigger: ReactNode;
};

type FormValues = {
  email: string;
  password: string;
  full_name: string;
  role: CreateUserFormValues["role"] | "";
};

const FIELDS = ["email", "password", "full_name", "role"] as const;

export function UserFormDialog({ user, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const isEdit = Boolean(user);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Editar usuario" : "Nuevo usuario"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "El email es el usuario de ingreso y no se puede cambiar."
              : "El usuario ingresa con este email y la contraseña inicial."}
          </DialogDescription>
        </DialogHeader>
        <UserForm
          // Remount so the form state is fresh every time the dialog opens.
          key={open ? "open" : "closed"}
          user={user}
          onDone={(message) => {
            toast.success(message);
            setOpen(false);
          }}
          onCancel={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function UserForm({
  user,
  onDone,
  onCancel,
}: {
  user?: UserListItem;
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser(user?.id ?? "");
  const isEdit = Boolean(user);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(
      isEdit ? updateUserSchema.omit({ id: true }) : createUserSchema,
    ) as never,
    defaultValues: {
      email: user?.email ?? "",
      password: "",
      full_name: user?.full_name ?? "",
      role: user && user.role !== "administrador" ? user.role : "",
    },
  });

  const onSubmit = handleSubmit(async () => {
    const values = getValues();
    const result = isEdit
      ? await updateMutation.mutateAsync({
          full_name: values.full_name,
          role: values.role as CreateUserFormValues["role"],
        })
      : await createMutation.mutateAsync(values as CreateUserFormValues);

    if (result.ok) {
      onDone(isEdit ? "Usuario actualizado" : "Usuario creado");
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="full_name">Nombre completo *</Label>
        <Input
          id="full_name"
          autoComplete="off"
          aria-invalid={!!errors.full_name}
          {...register("full_name")}
        />
        {fieldError("full_name")}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email *</Label>
        <Input
          id="email"
          type="email"
          autoComplete="off"
          readOnly={isEdit}
          disabled={isEdit}
          aria-invalid={!!errors.email}
          {...register("email")}
        />
        {fieldError("email")}
      </div>
      {!isEdit && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Contraseña inicial *</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          <p className="text-sm text-muted-foreground">Mínimo 8 caracteres.</p>
          {fieldError("password")}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="role">Rol *</Label>
        <Controller
          control={control}
          name="role"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="role" aria-invalid={!!errors.role}>
                <SelectValue placeholder="Elegí un rol" />
              </SelectTrigger>
              <SelectContent>
                {ASSIGNABLE_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {fieldError("role")}
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Guardando..."
            : isEdit
              ? "Guardar cambios"
              : "Crear usuario"}
        </Button>
      </div>
    </form>
  );
}
