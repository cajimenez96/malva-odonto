"use client";

import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  BOOLEAN_QUESTIONS,
  CONDITIONS,
  anamnesisUpdateSchema,
  type AnamnesisFormValues,
  type AnamnesisUpdateInput,
} from "../anamnesis";
import { useUpdateAnamnesis } from "../queries";
import type { PatientDetail } from "../schemas";

function toFormValues(p: PatientDetail): AnamnesisFormValues {
  const a = p.anamnesis;
  return {
    anamnesis: {
      underMedicalCare: a.underMedicalCare,
      seriousIllnessOrSurgery: a.seriousIllnessOrSurgery ?? "",
      takingMedication: a.takingMedication,
      medicationDetails: a.medicationDetails ?? "",
      takesAspirinFrequently: a.takesAspirinFrequently,
      isPregnant: a.isPregnant,
      previousTreatmentProblems: a.previousTreatmentProblems,
      smokes: a.smokes,
      conditions: {
        ...Object.fromEntries(
          CONDITIONS.map(([key]) => [key, a.conditions[key] ?? false]),
        ),
        otras: a.conditions.otras ?? "",
      },
    },
    general_notes: p.general_notes ?? "",
  };
}

function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean | undefined;
  onChange: (next: boolean) => void;
}) {
  const options = [
    { text: "Sí", value: true },
    { text: "No", value: false },
  ];
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="text-sm font-medium">{label}</span>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.text}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-11 min-w-16 flex-1 rounded-lg border px-4 text-[15px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none sm:flex-none",
              value === o.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background hover:bg-muted",
            )}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AnamnesisForm({ patient }: { patient: PatientDetail }) {
  const mutation = useUpdateAnamnesis(patient.id);
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<AnamnesisFormValues, unknown, AnamnesisUpdateInput>({
    resolver: zodResolver(anamnesisUpdateSchema),
    defaultValues: toFormValues(patient),
  });
  const takingMedication = useWatch({
    control,
    name: "anamnesis.takingMedication",
  });

  const onSubmit = handleSubmit(async () => {
    // Send raw values; the server re-validates and derives medical_alerts itself.
    const result = await mutation.mutateAsync(getValues());
    if (result.ok) {
      reset(toFormValues(result.data));
      toast.success("Historia clínica guardada");
      return;
    }
    setError("root", { message: result.error });
    toast.error(result.error);
  });

  const yesNo = (
    name: (typeof BOOLEAN_QUESTIONS)[number][0],
    label: string,
  ) => (
    <Controller
      key={name}
      control={control}
      name={`anamnesis.${name}`}
      render={({ field }) => (
        <YesNo
          label={label}
          value={field.value}
          onChange={(next) => {
            field.onChange(next);
            if (name === "takingMedication" && !next) {
              setValue("anamnesis.medicationDetails", "", {
                shouldDirty: true,
              });
            }
          }}
        />
      )}
    />
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        {yesNo("underMedicalCare", BOOLEAN_QUESTIONS[0][1])}

        <div className="flex flex-col gap-2">
          <Label htmlFor="seriousIllnessOrSurgery">
            ¿Tuvo alguna enfermedad grave u operación? ¿Cuál?
          </Label>
          <Input
            id="seriousIllnessOrSurgery"
            autoComplete="off"
            aria-invalid={!!errors.anamnesis?.seriousIllnessOrSurgery}
            {...register("anamnesis.seriousIllnessOrSurgery")}
          />
          {errors.anamnesis?.seriousIllnessOrSurgery && (
            <p className="text-sm text-destructive">
              {errors.anamnesis.seriousIllnessOrSurgery.message}
            </p>
          )}
        </div>

        {yesNo("takingMedication", BOOLEAN_QUESTIONS[1][1])}
        <div className="flex flex-col gap-2">
          <Label htmlFor="medicationDetails">¿Cuál?</Label>
          <Input
            id="medicationDetails"
            autoComplete="off"
            disabled={takingMedication !== true}
            aria-invalid={!!errors.anamnesis?.medicationDetails}
            {...register("anamnesis.medicationDetails")}
          />
          {errors.anamnesis?.medicationDetails && (
            <p className="text-sm text-destructive">
              {errors.anamnesis.medicationDetails.message}
            </p>
          )}
        </div>

        {BOOLEAN_QUESTIONS.slice(2).map(([name, label]) => yesNo(name, label))}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">
          ¿Padece o padeció alguna de estas afecciones?
        </legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CONDITIONS.map(([key, label]) => (
            <Controller
              key={key}
              control={control}
              name={`anamnesis.conditions.${key}`}
              render={({ field }) => (
                <label
                  htmlFor={`cond-${key}`}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm"
                >
                  <Checkbox
                    id={`cond-${key}`}
                    checked={field.value === true}
                    onCheckedChange={(c) => field.onChange(c === true)}
                  />
                  {label}
                </label>
              )}
            />
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="conditions-otras">Otras</Label>
          <Input
            id="conditions-otras"
            autoComplete="off"
            aria-invalid={!!errors.anamnesis?.conditions?.otras}
            {...register("anamnesis.conditions.otras")}
          />
          {errors.anamnesis?.conditions?.otras && (
            <p className="text-sm text-destructive">
              {errors.anamnesis.conditions.otras.message}
            </p>
          )}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="general_notes">Observaciones generales</Label>
        <Textarea
          id="general_notes"
          rows={4}
          aria-invalid={!!errors.general_notes}
          {...register("general_notes")}
        />
        {errors.general_notes && (
          <p className="text-sm text-destructive">
            {errors.general_notes.message}
          </p>
        )}
      </div>

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex sm:justify-end">
        <Button
          type="submit"
          className="h-11 w-full sm:w-auto"
          disabled={mutation.isPending || !isDirty}
        >
          {mutation.isPending ? "Guardando..." : "Guardar historia clínica"}
        </Button>
      </div>
    </form>
  );
}
