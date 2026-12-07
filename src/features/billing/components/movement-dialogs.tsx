"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatARS } from "@/features/patients/format";

import {
  useAddManualCharge,
  useCorrectMovement,
  useRegisterPayment,
  useVoidMovement,
} from "../queries";
import {
  chargeFormSchema,
  parseAmount,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  paymentFormSchema,
  voidFormSchema,
  type ChargeFormValues,
  type PaymentFormValues,
  type MovementItem,
  type PaymentMethod,
  type VoidFormValues,
} from "../schemas";

type ServerResult = {
  error: string;
  fieldErrors?: Record<string, string[]>;
};

function fieldError(message?: string) {
  return message && <p className="text-sm text-destructive">{message}</p>;
}

const today = () => format(new Date(), "yyyy-MM-dd");

type DialogProps = {
  patientId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PaymentDialog({
  patientId,
  open,
  onOpenChange,
  doctorId,
  doctorName,
  registeredByName,
}: DialogProps & {
  doctorId: string;
  doctorName: string;
  /** Set when a secretaria collects on behalf of the doctor. */
  registeredByName: string | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar pago</DialogTitle>
          <DialogDescription>
            El pago se descuenta del saldo del paciente.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open so the form resets on every opening. */}
        {open && (
          <PaymentForm
            patientId={patientId}
            doctorId={doctorId}
            doctorName={doctorName}
            registeredByName={registeredByName}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({
  patientId,
  doctorId,
  doctorName,
  registeredByName,
  correcting,
  onDone,
}: {
  patientId: string;
  doctorId: string;
  doctorName: string;
  registeredByName: string | null;
  /** When set, the form corrects this movement instead of registering a new one. */
  correcting?: MovementItem;
  onDone: () => void;
}) {
  const registerMutation = useRegisterPayment(patientId);
  const correctMutation = useCorrectMovement(patientId);
  const mutation = correcting ? correctMutation : registerMutation;
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: correcting
      ? {
          movement_date: correcting.movement_date,
          amount: String(correcting.amount),
          payment_method: correcting.payment_method ?? "",
          description: correcting.description,
        }
      : {
          movement_date: today(),
          amount: "",
          payment_method: "",
          description: "",
        },
  });

  const mapServerErrors = (result: ServerResult) => {
    let mapped = false;
    for (const field of [
      "movement_date",
      "amount",
      "payment_method",
      "description",
    ] as const) {
      const message = result.fieldErrors?.[field]?.[0];
      if (message) {
        setError(field, { message });
        mapped = true;
      }
    }
    if (!mapped) setError("root", { message: result.error });
  };

  const onSubmit = handleSubmit(async (values) => {
    if (correcting) {
      const result = await correctMutation.mutateAsync({
        movementId: correcting.id,
        movement_date: values.movement_date,
        amount: parseAmount(values.amount) as number,
        payment_method: values.payment_method as PaymentMethod,
        description: values.description,
      });
      if (result.ok) {
        toast.success("Movimiento corregido");
        onDone();
        return;
      }
      mapServerErrors(result);
      return;
    }
    const result = await registerMutation.mutateAsync({
      patient_id: patientId,
      // Only a secretaria's payload needs it; the server ignores it for odontólogas.
      ...(registeredByName ? { doctor_id: doctorId } : {}),
      movement_date: values.movement_date,
      amount: parseAmount(values.amount) as number,
      payment_method: values.payment_method as PaymentMethod,
      description: values.description,
    });
    if (result.ok) {
      toast.success("Pago registrado");
      onDone();
      return;
    }
    mapServerErrors(result);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="pay-date">Fecha *</Label>
          <Input
            id="pay-date"
            type="date"
            aria-invalid={!!errors.movement_date}
            {...register("movement_date")}
          />
          {fieldError(errors.movement_date?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="pay-amount">Monto (ARS) *</Label>
          <Input
            id="pay-amount"
            inputMode="decimal"
            placeholder="Ej: 30000"
            aria-invalid={!!errors.amount}
            {...register("amount")}
          />
          {fieldError(errors.amount?.message)}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="pay-method">Medio de pago *</Label>
        <Controller
          control={control}
          name="payment_method"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id="pay-method"
                className="w-full"
                aria-invalid={!!errors.payment_method}
              >
                <SelectValue placeholder="Elegí un medio de pago" />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {fieldError(errors.payment_method?.message)}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="pay-note">Observación</Label>
        <Textarea
          id="pay-note"
          rows={2}
          placeholder="Opcional"
          aria-invalid={!!errors.description}
          {...register("description")}
        />
        {fieldError(errors.description?.message)}
      </div>

      {registeredByName && !correcting ? (
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          <p>
            Cobra en nombre de:{" "}
            <span
              className="font-medium text-foreground"
              data-testid="receiver"
            >
              {doctorName}
            </span>
          </p>
          <p>
            Registrado por:{" "}
            <span
              className="font-medium text-foreground"
              data-testid="registered-by"
            >
              {registeredByName}
            </span>
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Odontóloga que recibe:{" "}
          <span className="font-medium text-foreground" data-testid="receiver">
            {doctorName}
          </span>
        </p>
      )}

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending
            ? "Guardando..."
            : correcting
              ? "Guardar corrección"
              : "Registrar pago"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ChargeDialog({ patientId, open, onOpenChange }: DialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agregar cargo manual</DialogTitle>
          <DialogDescription>
            El cargo se suma al saldo del paciente.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ChargeForm
            patientId={patientId}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ChargeForm({
  patientId,
  correcting,
  onDone,
}: {
  patientId: string;
  /** When set, the form corrects this movement instead of adding a new one. */
  correcting?: MovementItem;
  onDone: () => void;
}) {
  const addMutation = useAddManualCharge(patientId);
  const correctMutation = useCorrectMovement(patientId);
  const mutation = correcting ? correctMutation : addMutation;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChargeFormValues>({
    resolver: zodResolver(chargeFormSchema),
    defaultValues: correcting
      ? {
          movement_date: correcting.movement_date,
          amount: String(correcting.amount),
          description: correcting.description,
          notes: correcting.notes ?? "",
        }
      : {
          movement_date: today(),
          amount: "",
          description: "",
          notes: "",
        },
  });

  const onSubmit = handleSubmit(async (values) => {
    const payload = {
      movement_date: values.movement_date,
      amount: parseAmount(values.amount) as number,
      description: values.description,
      notes: values.notes,
    };
    const result = correcting
      ? await correctMutation.mutateAsync({
          movementId: correcting.id,
          ...payload,
        })
      : await addMutation.mutateAsync({ patient_id: patientId, ...payload });
    if (result.ok) {
      toast.success(correcting ? "Movimiento corregido" : "Cargo agregado");
      onDone();
      return;
    }
    let mapped = false;
    for (const field of [
      "movement_date",
      "amount",
      "description",
      "notes",
    ] as const) {
      const message = result.fieldErrors?.[field]?.[0];
      if (message) {
        setError(field, { message });
        mapped = true;
      }
    }
    if (!mapped) setError("root", { message: result.error });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="charge-date">Fecha *</Label>
          <Input
            id="charge-date"
            type="date"
            aria-invalid={!!errors.movement_date}
            {...register("movement_date")}
          />
          {fieldError(errors.movement_date?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="charge-amount">Monto (ARS) *</Label>
          <Input
            id="charge-amount"
            inputMode="decimal"
            placeholder="Ej: 20000"
            aria-invalid={!!errors.amount}
            {...register("amount")}
          />
          {fieldError(errors.amount?.message)}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="charge-description">Concepto *</Label>
        <Input
          id="charge-description"
          placeholder="Ej: Blanqueamiento"
          aria-invalid={!!errors.description}
          {...register("description")}
        />
        {fieldError(errors.description?.message)}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="charge-notes">Descripción</Label>
        <Textarea
          id="charge-notes"
          rows={3}
          placeholder="Opcional: detalle de lo realizado"
          aria-invalid={!!errors.notes}
          {...register("notes")}
        />
        {fieldError(errors.notes?.message)}
      </div>

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending
            ? "Guardando..."
            : correcting
              ? "Guardar corrección"
              : "Agregar cargo"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function VoidDialog({
  patientId,
  movement,
  onOpenChange,
}: {
  patientId: string;
  /** The movement being voided; the dialog is open while it is set. */
  movement: MovementItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!movement} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Anular movimiento</DialogTitle>
          <DialogDescription>
            {movement
              ? `${movement.description} · ${formatARS(movement.amount)}. `
              : ""}
            Queda en el historial como anulado y deja de contar en el saldo.
            Esta acción no se puede deshacer.
          </DialogDescription>
        </DialogHeader>
        {movement && (
          <VoidForm
            patientId={patientId}
            movementId={movement.id}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function VoidForm({
  patientId,
  movementId,
  onDone,
}: {
  patientId: string;
  movementId: string;
  onDone: () => void;
}) {
  const mutation = useVoidMovement(patientId);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<VoidFormValues>({
    resolver: zodResolver(voidFormSchema),
    defaultValues: { reason: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await mutation.mutateAsync({
      movementId,
      reason: values.reason,
    });
    if (result.ok) {
      toast.success("Movimiento anulado");
      onDone();
      return;
    }
    const message = result.fieldErrors?.reason?.[0];
    setError(message ? "reason" : "root", { message: message ?? result.error });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="void-reason">Motivo *</Label>
        <Textarea
          id="void-reason"
          rows={3}
          placeholder="Ej: monto equivocado"
          aria-invalid={!!errors.reason}
          {...register("reason")}
        />
        {fieldError(errors.reason?.message)}
      </div>

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? "Anulando..." : "Anular movimiento"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CorrectDialog({
  patientId,
  movement,
  doctorName,
  onOpenChange,
}: {
  patientId: string;
  /** The movement being corrected; the dialog is open while it is set. */
  movement: MovementItem | null;
  doctorName: string;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!movement} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {movement?.type === "pago" ? "Corregir pago" : "Corregir cargo"}
          </DialogTitle>
          <DialogDescription>
            El original queda anulado con motivo &quot;Corregido&quot; y se
            registra este en su lugar.
          </DialogDescription>
        </DialogHeader>
        {movement &&
          (movement.type === "pago" ? (
            <PaymentForm
              key={movement.id}
              patientId={patientId}
              doctorId={movement.registered_by?.id ?? ""}
              doctorName={doctorName}
              registeredByName={null}
              correcting={movement}
              onDone={() => onOpenChange(false)}
            />
          ) : (
            <ChargeForm
              key={movement.id}
              patientId={patientId}
              correcting={movement}
              onDone={() => onOpenChange(false)}
            />
          ))}
      </DialogContent>
    </Dialog>
  );
}
