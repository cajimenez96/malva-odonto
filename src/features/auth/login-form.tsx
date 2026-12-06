"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { signIn } from "./actions";
import { loginSchema, type LoginInput } from "./schemas";

export function LoginForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await signIn(values);
      if (result?.error) setServerError(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="text-primary-foreground">
          Email
        </Label>
        <Input
          id="email"
          className="border-transparent bg-white text-foreground focus-visible:ring-white/70"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          {...register("email")}
        />
        {errors.email && (
          <p className="rounded-md bg-white px-2 py-1 text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className="text-primary-foreground">
          Contraseña
        </Label>
        <Input
          id="password"
          className="border-transparent bg-white text-foreground focus-visible:ring-white/70"
          type="password"
          autoComplete="current-password"
          aria-invalid={!!errors.password}
          {...register("password")}
        />
        {errors.password && (
          <p className="rounded-md bg-white px-2 py-1 text-sm text-destructive">
            {errors.password.message}
          </p>
        )}
      </div>
      {serverError && (
        <p
          role="alert"
          className="rounded-md bg-white px-2 py-1 text-sm text-destructive"
        >
          {serverError}
        </p>
      )}
      <Button
        type="submit"
        disabled={isPending}
        className="bg-white text-primary hover:bg-white/90"
      >
        {isPending ? "Ingresando..." : "Ingresar"}
      </Button>
    </form>
  );
}
