"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parseAmount } from "@/features/billing/schemas";
import { useCreateEvolution } from "@/features/evolutions/queries";
import {
  attendedFormSchema,
  type AttendedFormValues,
} from "@/features/evolutions/schemas";

import { agendaKeys } from "../queries";
import type { PickedPatient } from "../schemas";

export type AttendedTarget = {
  appointmentId: string;
  patient: PickedPatient;
  /** Local date of the appointment ("yyyy-MM-dd"). */
  date: string;
};

const MAX_AMOUNT = 9_999_999_999;

function formatDisplayDate(date: string) {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

/** "Registrar atención": skippable dialog shown after marking an appointment "atendido". */
export function AttendedDialog({
  target,
  open,
  onOpenChange,
}: {
  target: AttendedTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar atención</DialogTitle>
          <DialogDescription>
            Dejá constancia de lo realizado. Podés omitirlo.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open so the form resets on every opening. */}
        {open && target ? (
          <AttendedForm target={target} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AttendedForm({
  target,
  onDone,
}: {
  target: AttendedTarget;
  onDone: () => void;
}) {
  const { patient, date, appointmentId } = target;
  const queryClient = useQueryClient();
  const mutation = useCreateEvolution(patient.id);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AttendedFormValues>({
    resolver: zodResolver(attendedFormSchema),
    defaultValues: {
      treatment: "",
      description: "",
      tooth_number: "",
      amount: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    let fee: number | null = null;
    if (values.amount.trim() !== "") {
      const parsed = parseAmount(values.amount);
      if (parsed === null || parsed <= 0 || parsed > MAX_AMOUNT) {
        setError("amount", { message: "Ingresá un monto válido mayor a 0" });
        return;
      }
      fee = parsed;
    }

    const result = await mutation.mutateAsync({
      patient_id: patient.id,
      appointment_id: appointmentId,
      evolution_date: date,
      tooth_number: values.tooth_number,
      lesion_location: "",
      treatment: values.treatment,
      rx_notes: "",
      observations: values.description,
      fee,
    });
    if (result.ok) {
      toast.success(
        fee ? "Atención y cargo registrados" : "Atención registrada",
      );
      await queryClient.invalidateQueries({
        queryKey: agendaKeys.appointments(),
      });
      onDone();
      return;
    }
    const map = {
      treatment: "treatment",
      observations: "description",
      tooth_number: "tooth_number",
      fee: "amount",
    } as const;
    let mapped = false;
    for (const [serverField, formField] of Object.entries(map)) {
      const message = result.fieldErrors?.[serverField]?.[0];
      if (message) {
        setError(formField, { message });
        mapped = true;
      }
    }
    if (!mapped) setError("root", { message: result.error });
  });

  const fieldError = (message?: string) =>
    message && <p className="text-sm text-destructive">{message}</p>;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <p className="rounded-md border bg-muted px-3 py-2 text-sm">
        <span className="font-medium" data-testid="attended-patient">
          {patient.last_name}, {patient.first_name}
        </span>{" "}
        <span className="text-muted-foreground">
          · {formatDisplayDate(date)}
        </span>
      </p>

      <div className="flex flex-col gap-2">
        <Label htmlFor="attended-treatment">Concepto / tratamiento *</Label>
        <Input
          id="attended-treatment"
          placeholder="Ej: Limpieza y control"
          aria-invalid={!!errors.treatment}
          {...register("treatment")}
        />
        {fieldError(errors.treatment?.message)}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="attended-description">Descripción</Label>
        <Textarea
          id="attended-description"
          rows={3}
          placeholder="Opcional: qué se hizo en la consulta"
          aria-invalid={!!errors.description}
          {...register("description")}
        />
        {fieldError(errors.description?.message)}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="attended-tooth">Pieza dental (FDI)</Label>
          <Input
            id="attended-tooth"
            placeholder="Opcional. Ej: 16"
            aria-invalid={!!errors.tooth_number}
            {...register("tooth_number")}
          />
          {fieldError(errors.tooth_number?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="attended-amount">Monto (ARS)</Label>
          <Input
            id="attended-amount"
            inputMode="decimal"
            placeholder="Opcional. Ej: 40000"
            aria-invalid={!!errors.amount}
            {...register("amount")}
          />
          {fieldError(errors.amount?.message)}
        </div>
      </div>

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Omitir
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Guardando..." : "Guardar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
