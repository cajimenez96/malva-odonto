"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { callAction } from "@/lib/action-result";

import { changeTemporaryPassword } from "./actions";
import { changePasswordSchema, type ChangePasswordInput } from "./schemas";

const INPUT_CLASS =
  "border-transparent bg-white text-foreground focus-visible:ring-white/70";
const ERROR_CLASS = "rounded-md bg-white px-2 py-1 text-sm text-destructive";

export function ChangePasswordForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      // On success the action redirects, so it only ever resolves with a failure.
      const result = await callAction(() => changeTemporaryPassword(values));
      if (result.ok) return;
      const message = result.fieldErrors?.password?.[0];
      if (message) setError("password", { message });
      else setServerError(result.error);
    });
  });

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className="text-primary-foreground">
            Nueva contraseña
          </Label>
          <PasswordInput
            id="password"
            className={INPUT_CLASS}
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          {errors.password && (
            <p className={ERROR_CLASS}>{errors.password.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm" className="text-primary-foreground">
            Confirmar contraseña
          </Label>
          <PasswordInput
            id="confirm"
            className={INPUT_CLASS}
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            {...register("confirm")}
          />
          {errors.confirm && (
            <p className={ERROR_CLASS}>{errors.confirm.message}</p>
          )}
        </div>
        {serverError && (
          <p role="alert" className={ERROR_CLASS}>
            {serverError}
          </p>
        )}
        <Button
          type="submit"
          disabled={isPending}
          variant="outline"
          className="bg-primary text-primary-foreground hover:text-primary hover:bg-white/90"
        >
          {isPending ? "Guardando..." : "Guardar contraseña"}
        </Button>
      </form>
      {/* Native POST, same as the user menu: a full-page navigation ends the session cleanly. */}
      <form action="/auth/signout" method="post">
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          className="w-full text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
        >
          Cerrar sesión
        </Button>
      </form>
    </div>
  );
}
