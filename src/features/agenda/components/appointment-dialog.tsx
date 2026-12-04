"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { QuickPatientForm } from "@/features/patients/components/quick-patient-form";
import { cn } from "@/lib/utils";

import { useCreateAppointment } from "../queries";
import {
  appointmentFormSchema,
  DEFAULT_DURATION_MINUTES,
  MAX_DURATION_MINUTES,
  toStartTimeIso,
  type AppointmentFormValues,
  type PickedPatient,
} from "../schemas";
import { PatientPicker } from "./patient-picker";

const DURATION_CHOICES = [15, 30, 45, 60] as const;

export type AppointmentDialogMode = "create" | "edit";

export type AppointmentInitialValues = Partial<
  Omit<AppointmentFormValues, "patient_id">
> & {
  /** Preselected patient (create from a patient screen, or edit mode). */
  patient?: PickedPatient | null;
};

export type AppointmentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "edit" is reserved for MAL-11 (the form is ready, the update action is not). */
  mode: AppointmentDialogMode;
  initialValues?: AppointmentInitialValues;
  /** Required in edit mode (MAL-11). */
  appointmentId?: string;
  /** Read-only "Profesional" shown in the dialog. */
  doctorName: string;
};

/**
 * Create/edit appointment dialog. The form body is mounted only while open, so every
 * opening starts from `initialValues` without manual resets.
 */
export function AppointmentDialog({
  open,
  onOpenChange,
  mode,
  initialValues,
  appointmentId,
  doctorName,
}: AppointmentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Nuevo turno" : "Editar turno"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Elegí el paciente, el horario y la duración."
              : "Modificá los datos del turno."}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <AppointmentFormBody
            mode={mode}
            initialValues={initialValues}
            appointmentId={appointmentId}
            doctorName={doctorName}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AppointmentFormBody({
  mode,
  initialValues,
  doctorName,
  onClose,
}: Omit<AppointmentDialogProps, "open" | "onOpenChange"> & {
  onClose: () => void;
}) {
  const mutation = useCreateAppointment();
  const [patient, setPatient] = useState<PickedPatient | null>(
    initialValues?.patient ?? null,
  );
  const [creatingPatient, setCreatingPatient] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentFormSchema),
    defaultValues: {
      patient_id: initialValues?.patient?.id ?? "",
      date: initialValues?.date ?? "",
      time: initialValues?.time ?? "",
      duration_minutes:
        initialValues?.duration_minutes ?? DEFAULT_DURATION_MINUTES,
      notes: initialValues?.notes ?? "",
    },
  });

  const duration = useWatch({ control, name: "duration_minutes" });

  const selectPatient = (p: PickedPatient | null) => {
    setPatient(p);
    setValue("patient_id", p?.id ?? "", { shouldValidate: !!p });
    if (p) clearErrors("patient_id");
  };

  const onSubmit = handleSubmit(async (values) => {
    const startTime = toStartTimeIso(values.date, values.time);
    if (!startTime) {
      setError("time", { message: "Fecha u hora inválida" });
      return;
    }
    if (mode === "edit") {
      // MAL-11 plugs the update mutation here.
      setError("root", { message: "La edición todavía no está disponible" });
      return;
    }
    const result = await mutation.mutateAsync({
      patient_id: values.patient_id,
      start_time: startTime,
      duration_minutes: values.duration_minutes,
      notes: values.notes,
    });
    if (result.ok) {
      toast.success("Turno creado");
      onClose();
      return;
    }
    const fieldMap = {
      patient_id: "patient_id",
      start_time: "time",
      duration_minutes: "duration_minutes",
      notes: "notes",
    } as const;
    let mapped = false;
    for (const [serverField, formField] of Object.entries(fieldMap)) {
      const message = result.fieldErrors?.[serverField]?.[0];
      if (message) {
        setError(formField, { message });
        mapped = true;
      }
    }
    if (!mapped) setError("root", { message: result.error });
  });

  if (creatingPatient) {
    return (
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Nuevo paciente</h3>
        <QuickPatientForm
          onCancel={() => setCreatingPatient(false)}
          onCreated={(created) => {
            selectPatient(created);
            setCreatingPatient(false);
            toast.success("Paciente creado");
          }}
        />
      </div>
    );
  }

  const fieldError = (message?: string) =>
    message && <p className="text-sm text-destructive">{message}</p>;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="patient-search">Paciente *</Label>
        <PatientPicker
          value={patient}
          onChange={selectPatient}
          onCreateRequested={() => setCreatingPatient(true)}
          invalid={!!errors.patient_id}
        />
        {fieldError(errors.patient_id?.message)}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="appointment-date">Fecha *</Label>
          <Input
            id="appointment-date"
            type="date"
            aria-invalid={!!errors.date}
            {...register("date")}
          />
          {fieldError(errors.date?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="appointment-time">Hora *</Label>
          <Input
            id="appointment-time"
            type="time"
            step={900}
            aria-invalid={!!errors.time}
            {...register("time")}
          />
          {fieldError(errors.time?.message)}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="appointment-duration">Duración (minutos) *</Label>
        <div
          role="group"
          aria-label="Duraciones rápidas"
          className="flex flex-wrap gap-2"
        >
          {DURATION_CHOICES.map((minutes) => (
            <Button
              key={minutes}
              type="button"
              variant={duration === minutes ? "default" : "outline"}
              aria-pressed={duration === minutes}
              className="h-11 min-w-16 flex-1 sm:flex-none"
              onClick={() =>
                setValue("duration_minutes", minutes, { shouldValidate: true })
              }
            >
              {minutes} min
            </Button>
          ))}
        </div>
        <Controller
          control={control}
          name="duration_minutes"
          render={({ field }) => (
            <Input
              id="appointment-duration"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DURATION_MINUTES}
              step={5}
              aria-invalid={!!errors.duration_minutes}
              className={cn("sm:max-w-40")}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              value={Number.isNaN(field.value) ? "" : field.value}
              onChange={(e) => field.onChange(e.target.valueAsNumber)}
            />
          )}
        />
        {fieldError(errors.duration_minutes?.message)}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="appointment-notes">Notas</Label>
        <Textarea
          id="appointment-notes"
          rows={3}
          aria-invalid={!!errors.notes}
          {...register("notes")}
        />
        {fieldError(errors.notes?.message)}
      </div>

      <p className="text-sm text-muted-foreground">
        Profesional:{" "}
        <span className="font-medium text-foreground" data-testid="doctor-name">
          {doctorName}
        </span>
      </p>

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending
            ? "Guardando..."
            : mode === "create"
              ? "Crear turno"
              : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
