"use client";

import { useState } from "react";
import Link from "next/link";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { QuickPatientForm } from "@/features/patients/components/quick-patient-form";
import { cn } from "@/lib/utils";
import { addMinutes, startOfDay } from "date-fns";
import { WhatsappReminderButton } from "@/components/whatsapp-reminder-button";
import { appointmentReminderMessage } from "@/lib/whatsapp";

import {
  useCheckAppointmentEvolution,
  useCreateAppointment,
  useDeleteAppointment,
  useUpdateAppointment,
} from "../queries";
import {
  APPOINTMENT_STATUSES,
  appointmentFormSchema,
  DEFAULT_DURATION_MINUTES,
  MAX_DURATION_MINUTES,
  toStartTimeIso,
  type AppointmentFormValues,
  type AgendaDoctor,
  type AppointmentStatus,
  type PickedPatient,
  type WorkingHoursByDoctor,
} from "../schemas";
import { doctorTitle, isOutsideWorkingHours } from "../working-hours";
import { AttendedDialog, type AttendedTarget } from "./attended-dialog";
import { PatientPicker } from "./patient-picker";
import { statusLabel } from "./status-chip";

const DURATION_CHOICES = [15, 30, 45, 60] as const;

export type AppointmentDialogMode = "create" | "edit";

export type AppointmentInitialValues = Partial<
  Omit<AppointmentFormValues, "patient_id">
> & {
  /** Preselected patient (create from a patient screen, or edit mode). */
  patient?: PickedPatient | null;
  /** Current status (edit mode). */
  status?: AppointmentStatus;
};

export type AppointmentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: AppointmentDialogMode;
  initialValues?: AppointmentInitialValues;
  /** Required in edit mode. */
  appointmentId?: string;
  /** "Profesional" shown in the dialog (owner of the appointment in edit mode). */
  doctorName: string;
  /** Edit mode on another doctor's appointment: no inputs, no save/delete/status. */
  readOnly?: boolean;
  /** A secretaria books/edits for any doctor: she picks the doctor and never opens the clinical "Registrar atención". */
  isSecretaria?: boolean;
  /** Active doctors, for the secretaria's doctor select. */
  doctors?: AgendaDoctor[];
  /** Weekly schedules per doctor: saving outside them asks for confirmation (never blocks). */
  workingHours?: WorkingHoursByDoctor;
  /** Owner of the appointment (edit) or the session doctor (create by an odontologa). */
  doctorId?: string;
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
  readOnly = false,
  isSecretaria = false,
  doctors = [],
  workingHours,
  doctorId,
}: AppointmentDialogProps) {
  // "Registrar atención" is offered after the appointment dialog closes, so it lives here.
  const [attended, setAttended] = useState<AttendedTarget | null>(null);
  const [attendedOpen, setAttendedOpen] = useState(false);

  return (
    <>
      <AttendedDialog
        target={attended}
        open={attendedOpen}
        onOpenChange={setAttendedOpen}
      />
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {mode === "create"
                ? "Nuevo turno"
                : readOnly
                  ? "Detalle del turno"
                  : "Editar turno"}
            </DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? "Elegí el paciente, el horario y la duración."
                : readOnly
                  ? "Podés ver los datos, pero no modificarlos."
                  : "Modificá los datos del turno."}
            </DialogDescription>
          </DialogHeader>
          {open ? (
            <AppointmentFormBody
              mode={mode}
              initialValues={initialValues}
              appointmentId={appointmentId}
              doctorName={doctorName}
              readOnly={readOnly}
              isSecretaria={isSecretaria}
              doctors={doctors}
              workingHours={workingHours}
              doctorId={doctorId}
              onClose={() => onOpenChange(false)}
              onAttended={(target) => {
                setAttended(target);
                setAttendedOpen(true);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function AppointmentFormBody({
  mode,
  initialValues,
  appointmentId,
  doctorName,
  readOnly = false,
  isSecretaria = false,
  doctors = [],
  workingHours,
  doctorId,
  onClose,
  onAttended,
}: Omit<AppointmentDialogProps, "open" | "onOpenChange"> & {
  onClose: () => void;
  onAttended: (target: AttendedTarget) => void;
}) {
  const checkEvolution = useCheckAppointmentEvolution();
  const createMutation = useCreateAppointment();
  const updateMutation = useUpdateAppointment();
  const deleteMutation = useDeleteAppointment();
  const mutation = mode === "edit" ? updateMutation : createMutation;
  const [status, setStatus] = useState<AppointmentStatus>(
    initialValues?.status ?? "pendiente",
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [today] = useState(() => startOfDay(new Date()));
  const [patient, setPatient] = useState<PickedPatient | null>(
    initialValues?.patient ?? null,
  );
  const [creatingPatient, setCreatingPatient] = useState(false);
  /** Doctor title shown while the "outside working hours" confirmation is open. */
  const [outsideHoursTitle, setOutsideHoursTitle] = useState<string | null>(
    null,
  );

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
      doctor_id:
        initialValues?.doctor_id ??
        (isSecretaria && doctors.length === 1 ? doctors[0].id : ""),
      date: initialValues?.date ?? "",
      time: initialValues?.time ?? "",
      duration_minutes:
        initialValues?.duration_minutes ?? DEFAULT_DURATION_MINUTES,
      notes: initialValues?.notes ?? "",
    },
  });

  const duration = useWatch({ control, name: "duration_minutes" });
  // Reminder only for saved appointments that are not cancelled and start today or later.
  const savedStart =
    mode === "edit" && initialValues?.date && initialValues.time
      ? new Date(`${initialValues.date}T${initialValues.time}`)
      : null;
  const reminderStart =
    savedStart &&
    !Number.isNaN(savedStart.getTime()) &&
    savedStart >= today &&
    (initialValues?.status === "pendiente" ||
      initialValues?.status === "confirmado")
      ? savedStart
      : null;
  const showDoctorSelect = isSecretaria && mode === "create";

  const selectPatient = (p: PickedPatient | null) => {
    setPatient(p);
    setValue("patient_id", p?.id ?? "", { shouldValidate: !!p });
    if (p) clearErrors("patient_id");
  };

  const mapServerErrors = (result: {
    error: string;
    fieldErrors?: Record<string, string[]>;
  }) => {
    const fieldMap = {
      patient_id: "patient_id",
      doctor_id: "doctor_id",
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
  };

  const save = async (values: AppointmentFormValues, startTime: string) => {
    if (mode === "edit") {
      if (!appointmentId || readOnly) return;
      const updated = await updateMutation.mutateAsync({
        id: appointmentId,
        payload: {
          start_time: startTime,
          duration_minutes: values.duration_minutes,
          notes: values.notes,
          status,
        },
      });
      if (updated.ok) {
        toast.success("Turno actualizado");
        // "Registrar atención" is a clinical action of the appointment's doctor; a secretaria never opens it.
        if (
          !isSecretaria &&
          status === "atendido" &&
          initialValues?.status !== "atendido" &&
          patient
        ) {
          const link = await checkEvolution.mutateAsync(appointmentId);
          if (link.ok && !link.data.linked) {
            onAttended({ appointmentId, patient, date: values.date });
          }
        }
        onClose();
        return;
      }
      mapServerErrors(updated);
      return;
    }
    const result = await createMutation.mutateAsync({
      patient_id: values.patient_id,
      ...(isSecretaria ? { doctor_id: values.doctor_id } : {}),
      start_time: startTime,
      duration_minutes: values.duration_minutes,
      notes: values.notes,
    });
    if (result.ok) {
      toast.success("Turno creado");
      onClose();
      return;
    }
    mapServerErrors(result);
  };

  /** Doctor the appointment belongs to, for the working-hours check. */
  const resolveDoctor = (values: AppointmentFormValues) => {
    if (mode === "create" && isSecretaria) {
      const doctor = doctors.find((d) => d.id === values.doctor_id);
      return { id: values.doctor_id, name: doctor?.full_name ?? doctorName };
    }
    return { id: doctorId, name: doctorName };
  };

  const onSubmit = handleSubmit(async (values) => {
    const startTime = toStartTimeIso(values.date, values.time);
    if (!startTime) {
      setError("time", { message: "Fecha u hora inválida" });
      return;
    }
    if (mode === "create" && isSecretaria && !values.doctor_id) {
      setError("doctor_id", { message: "Seleccioná una odontóloga" });
      return;
    }
    // Editing only the status/notes of an existing appointment is not a new time choice.
    const timeChanged =
      mode === "create" ||
      values.date !== initialValues?.date ||
      values.time !== initialValues?.time ||
      values.duration_minutes !== initialValues?.duration_minutes;
    if (timeChanged) {
      const doctor = resolveDoctor(values);
      const start = new Date(startTime);
      const slots = (doctor.id && workingHours?.[doctor.id]) || [];
      if (
        isOutsideWorkingHours(
          start,
          addMinutes(start, values.duration_minutes),
          slots,
        )
      ) {
        setOutsideHoursTitle(doctorTitle(doctor.name));
        return;
      }
    }
    await save(values, startTime);
  });

  // Confirmed from the warning: re-validates the current form values and saves.
  const onConfirmOutsideHours = handleSubmit(async (values) => {
    setOutsideHoursTitle(null);
    const startTime = toStartTimeIso(values.date, values.time);
    if (!startTime) {
      setError("time", { message: "Fecha u hora inválida" });
      return;
    }
    await save(values, startTime);
  });

  const onDelete = async () => {
    if (!appointmentId || readOnly) return;
    setDeleteError(null);
    const result = await deleteMutation.mutateAsync(appointmentId);
    if (result.ok) {
      toast.success("Turno eliminado");
      onClose();
      return;
    }
    setConfirmingDelete(false);
    setDeleteError(result.error);
  };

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
      {readOnly && (
        <p
          role="note"
          className="rounded-md border bg-muted px-3 py-2 text-sm text-muted-foreground"
        >
          Turno de {doctorName} — solo lectura
        </p>
      )}
      {mode === "edit" ? (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Paciente</span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm" data-testid="patient-name">
              {patient ? `${patient.last_name}, ${patient.first_name}` : ""}
            </span>
            {patient && (
              <Link
                href={`/pacientes/${patient.id}`}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Ir a ficha del paciente
              </Link>
            )}
          </div>
          {reminderStart && patient && (
            <WhatsappReminderButton
              className="self-start"
              phone={patient.phone}
              message={appointmentReminderMessage({
                patientFirstName: patient.first_name,
                doctorName: doctorTitle(doctorName),
                startsAt: reminderStart,
              })}
            />
          )}
        </div>
      ) : (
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
      )}

      <fieldset
        disabled={readOnly}
        className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0"
      >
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
                  setValue("duration_minutes", minutes, {
                    shouldValidate: true,
                  })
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

        {mode === "edit" && !readOnly && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="appointment-status">Estado</Label>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as AppointmentStatus)}
            >
              <SelectTrigger
                id="appointment-status"
                className="w-full sm:max-w-56"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {APPOINTMENT_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {statusLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </fieldset>

      {showDoctorSelect ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="appointment-doctor">Odontóloga *</Label>
          <Controller
            control={control}
            name="doctor_id"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(v) => {
                  field.onChange(v);
                  clearErrors("doctor_id");
                }}
              >
                <SelectTrigger
                  id="appointment-doctor"
                  aria-invalid={!!errors.doctor_id}
                  className="w-full sm:max-w-72"
                >
                  <SelectValue placeholder="Seleccioná una odontóloga" />
                </SelectTrigger>
                <SelectContent>
                  {doctors.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      <span
                        aria-hidden
                        className="size-3 rounded-sm"
                        style={{ backgroundColor: d.calendar_color }}
                      />
                      {d.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {fieldError(errors.doctor_id?.message)}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Profesional:{" "}
          <span
            className="font-medium text-foreground"
            data-testid="doctor-name"
          >
            {doctorName}
          </span>
        </p>
      )}

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      {deleteError && (
        <p role="alert" className="text-sm text-destructive">
          {deleteError}
        </p>
      )}

      {readOnly ? (
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      ) : confirmingDelete ? (
        <div
          role="alertdialog"
          aria-label="Confirmar eliminación"
          className="flex flex-col gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3"
        >
          <p className="text-sm font-medium">
            ¿Eliminar este turno? Esta acción no se puede deshacer.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setConfirmingDelete(false)}
            >
              No, volver
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={onDelete}
            >
              {deleteMutation.isPending ? "Eliminando..." : "Sí, eliminar"}
            </Button>
          </div>
        </div>
      ) : outsideHoursTitle ? (
        <div
          role="alertdialog"
          aria-label="Confirmar turno fuera de horario"
          className="flex flex-col gap-3 rounded-md border border-warning/40 bg-warning-soft p-3"
        >
          <p className="text-sm font-medium">
            Este turno está fuera del horario de atención de {outsideHoursTitle}
            . ¿Querés guardarlo igual?
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOutsideHoursTitle(null)}
            >
              No, volver
            </Button>
            <Button type="button" onClick={onConfirmOutsideHours}>
              Sí, guardar igual
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {mode === "edit" && (
            <Button
              type="button"
              variant="destructive"
              className="sm:mr-auto"
              onClick={() => {
                setDeleteError(null);
                setConfirmingDelete(true);
              }}
            >
              Eliminar turno
            </Button>
          )}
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
      )}
    </form>
  );
}
