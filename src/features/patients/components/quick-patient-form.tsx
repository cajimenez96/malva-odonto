"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCreatePatient } from "../queries";
import {
  quickPatientSchema,
  type CreatedPatient,
  type QuickPatientFormValues,
  type QuickPatientInput,
} from "../schemas";

type Props = {
  onCreated: (patient: CreatedPatient) => void;
  onCancel?: () => void;
};

const FIELDS = [
  "last_name",
  "first_name",
  "phone",
  "dni",
  "health_insurance",
  "birth_date",
] as const;

export function QuickPatientForm({ onCreated, onCancel }: Props) {
  const mutation = useCreatePatient();
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<QuickPatientFormValues, unknown, QuickPatientInput>({
    resolver: zodResolver(quickPatientSchema),
    defaultValues: {
      last_name: "",
      first_name: "",
      phone: "",
      dni: "",
      health_insurance: "",
      birth_date: "",
    },
  });

  const onSubmit = handleSubmit(async () => {
    // Send the raw (string) form values; the server re-validates and normalizes.
    const result = await mutation.mutateAsync(getValues());
    if (result.ok) {
      onCreated(result.data);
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
          <Label htmlFor="last_name">Apellido *</Label>
          <Input
            id="last_name"
            autoComplete="off"
            aria-invalid={!!errors.last_name}
            {...register("last_name")}
          />
          {fieldError("last_name")}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="first_name">Nombre *</Label>
          <Input
            id="first_name"
            autoComplete="off"
            aria-invalid={!!errors.first_name}
            {...register("first_name")}
          />
          {fieldError("first_name")}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">Teléfono *</Label>
        <Input
          id="phone"
          type="tel"
          autoComplete="off"
          aria-invalid={!!errors.phone}
          {...register("phone")}
        />
        {fieldError("phone")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="dni">DNI</Label>
          <Input
            id="dni"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!errors.dni}
            {...register("dni")}
          />
          {fieldError("dni")}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="birth_date">Fecha de nacimiento</Label>
          <Input
            id="birth_date"
            type="date"
            aria-invalid={!!errors.birth_date}
            {...register("birth_date")}
          />
          {fieldError("birth_date")}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="health_insurance">Obra social</Label>
        <Input
          id="health_insurance"
          autoComplete="off"
          aria-invalid={!!errors.health_insurance}
          {...register("health_insurance")}
        />
        {fieldError("health_insurance")}
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Guardando..." : "Crear paciente"}
        </Button>
      </div>
    </form>
  );
}
