"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useUpdatePatient } from "../queries";
import {
  patientUpdateSchema,
  type PatientDetail,
  type PatientFormValues,
  type PatientUpdateInput,
} from "../schemas";

type FieldName = keyof PatientFormValues;

const FIELDS: {
  name: FieldName;
  label: string;
  required?: boolean;
  type?: string;
  inputMode?: "numeric";
}[] = [
  { name: "last_name", label: "Apellido", required: true },
  { name: "first_name", label: "Nombre", required: true },
  { name: "birth_date", label: "Fecha de nacimiento", type: "date" },
  { name: "dni", label: "DNI", inputMode: "numeric" },
  { name: "health_insurance", label: "Obra social" },
  { name: "health_insurance_number", label: "N° de afiliado" },
  { name: "address", label: "Domicilio" },
  { name: "city", label: "Localidad" },
  { name: "phone", label: "Teléfono", required: true, type: "tel" },
  { name: "alt_phone", label: "Celular / teléfono alternativo", type: "tel" },
];

function toFormValues(p: PatientDetail): PatientFormValues {
  return {
    last_name: p.last_name,
    first_name: p.first_name,
    phone: p.phone,
    alt_phone: p.alt_phone ?? "",
    dni: p.dni ?? "",
    birth_date: p.birth_date ?? "",
    address: p.address ?? "",
    city: p.city ?? "",
    health_insurance: p.health_insurance ?? "",
    health_insurance_number: p.health_insurance_number ?? "",
  };
}

export function PatientForm({ patient }: { patient: PatientDetail }) {
  const mutation = useUpdatePatient(patient.id);
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<PatientFormValues, unknown, PatientUpdateInput>({
    resolver: zodResolver(patientUpdateSchema),
    defaultValues: toFormValues(patient),
  });

  const onSubmit = handleSubmit(async () => {
    // Send raw string values; the server re-validates and normalizes.
    const result = await mutation.mutateAsync(getValues());
    if (result.ok) {
      reset(toFormValues(result.data));
      toast.success("Datos guardados");
      return;
    }
    let mapped = false;
    for (const { name } of FIELDS) {
      const message = result.fieldErrors?.[name]?.[0];
      if (message) {
        setError(name, { message });
        mapped = true;
      }
    }
    if (!mapped) {
      setError("root", { message: result.error });
      toast.error(result.error);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ name, label, required, type, inputMode }) => (
          <div key={name} className="flex flex-col gap-2">
            <Label htmlFor={name}>
              {label}
              {required ? " *" : ""}
            </Label>
            <Input
              id={name}
              type={type}
              inputMode={inputMode}
              autoComplete="off"
              aria-invalid={!!errors[name]}
              {...register(name)}
            />
            {errors[name] && (
              <p className="text-sm text-destructive">
                {errors[name]?.message}
              </p>
            )}
          </div>
        ))}
      </div>
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex sm:justify-end">
        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={mutation.isPending || !isDirty}
        >
          {mutation.isPending ? "Guardando..." : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
