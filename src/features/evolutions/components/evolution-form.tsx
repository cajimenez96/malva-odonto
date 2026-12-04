"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatARS } from "@/features/patients/format";

import { useCreateEvolution, useUpdateEvolution } from "../queries";
import {
  evolutionFormSchema,
  parseFee,
  type EvolutionFormValues,
  type EvolutionItem,
} from "../schemas";

type EvolutionFormProps = {
  patientId: string;
  /** When present the form edits this evolution (the fee field is hidden). */
  evolution?: EvolutionItem;
  onDone: () => void;
};

const FIELD_MAP = [
  "evolution_date",
  "tooth_number",
  "lesion_location",
  "treatment",
  "rx_notes",
  "observations",
  "fee",
] as const;

function fieldError(message?: string) {
  return message && <p className="text-sm text-destructive">{message}</p>;
}

export function EvolutionForm({
  patientId,
  evolution,
  onDone,
}: EvolutionFormProps) {
  const isEdit = !!evolution;
  const createMutation = useCreateEvolution(patientId);
  const updateMutation = useUpdateEvolution(patientId);
  const pending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EvolutionFormValues>({
    resolver: zodResolver(evolutionFormSchema),
    defaultValues: {
      evolution_date:
        evolution?.evolution_date ?? format(new Date(), "yyyy-MM-dd"),
      tooth_number: evolution?.tooth_number ?? "",
      lesion_location: evolution?.lesion_location ?? "",
      treatment: evolution?.treatment ?? "",
      rx_notes: evolution?.rx_notes ?? "",
      observations: evolution?.observations ?? "",
      fee: "",
    },
  });

  const mapServerErrors = (result: {
    error: string;
    fieldErrors?: Record<string, string[]>;
  }) => {
    let mapped = false;
    for (const field of FIELD_MAP) {
      const message = result.fieldErrors?.[field]?.[0];
      if (message) {
        setError(field, { message });
        mapped = true;
      }
    }
    if (!mapped) setError("root", { message: result.error });
  };

  const onSubmit = handleSubmit(async (values) => {
    const common = {
      evolution_date: values.evolution_date,
      tooth_number: values.tooth_number,
      lesion_location: values.lesion_location,
      treatment: values.treatment,
      rx_notes: values.rx_notes,
      observations: values.observations,
    };

    if (evolution) {
      const result = await updateMutation.mutateAsync({
        id: evolution.id,
        payload: common,
      });
      if (result.ok) {
        toast.success("Evolución actualizada");
        onDone();
        return;
      }
      mapServerErrors(result);
      return;
    }

    const fee = values.fee.trim() === "" ? null : parseFee(values.fee);
    const result = await createMutation.mutateAsync({
      patient_id: patientId,
      ...common,
      fee,
    });
    if (result.ok) {
      toast.success(
        result.data.fee
          ? `Evolución registrada y cargo de ${formatARS(result.data.fee)} generado`
          : "Evolución registrada",
      );
      onDone();
      return;
    }
    mapServerErrors(result);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="evo-date">Fecha *</Label>
          <Input
            id="evo-date"
            type="date"
            aria-invalid={!!errors.evolution_date}
            {...register("evolution_date")}
          />
          {fieldError(errors.evolution_date?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="evo-tooth">Pieza dental</Label>
          <Input
            id="evo-tooth"
            inputMode="numeric"
            placeholder="Ej: 46"
            aria-invalid={!!errors.tooth_number}
            {...register("tooth_number")}
          />
          {fieldError(errors.tooth_number?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="evo-location">Ubicación / lesión</Label>
          <Input
            id="evo-location"
            placeholder="Ej: cara oclusal"
            aria-invalid={!!errors.lesion_location}
            {...register("lesion_location")}
          />
          {fieldError(errors.lesion_location?.message)}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="evo-treatment">Tratamiento realizado *</Label>
        <Textarea
          id="evo-treatment"
          rows={3}
          aria-invalid={!!errors.treatment}
          {...register("treatment")}
        />
        {fieldError(errors.treatment?.message)}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="evo-rx">Conductometría / notas de RX</Label>
          <Textarea
            id="evo-rx"
            rows={2}
            aria-invalid={!!errors.rx_notes}
            {...register("rx_notes")}
          />
          {fieldError(errors.rx_notes?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="evo-observations">Observaciones</Label>
          <Textarea
            id="evo-observations"
            rows={2}
            aria-invalid={!!errors.observations}
            {...register("observations")}
          />
          {fieldError(errors.observations?.message)}
        </div>
      </div>

      {!isEdit && (
        <div className="flex flex-col gap-2 sm:max-w-xs">
          <Label htmlFor="evo-fee">Arancel (ARS)</Label>
          <Input
            id="evo-fee"
            inputMode="decimal"
            placeholder="Opcional. Ej: 55000"
            aria-invalid={!!errors.fee}
            {...register("fee")}
          />
          <p className="text-xs text-muted-foreground">
            Si lo completás, se genera un cargo en la cuenta corriente.
          </p>
          {fieldError(errors.fee?.message)}
        </div>
      )}

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {pending
            ? "Guardando..."
            : isEdit
              ? "Guardar cambios"
              : "Registrar evolución"}
        </Button>
      </div>
    </form>
  );
}
