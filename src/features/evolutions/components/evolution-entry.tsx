"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatARS } from "@/features/patients/format";

import { useDeleteEvolution } from "../queries";
import type { EvolutionItem } from "../schemas";
import { EvolutionForm } from "./evolution-form";

function Detail({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="flex flex-col">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm whitespace-pre-wrap">{value}</dd>
    </div>
  );
}

export function EvolutionEntry({
  evolution,
  patientId,
  isOwn,
}: {
  evolution: EvolutionItem;
  patientId: string;
  isOwn: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteMutation = useDeleteEvolution(patientId);

  const onDelete = async () => {
    setDeleteError(null);
    const result = await deleteMutation.mutateAsync(evolution.id);
    if (result.ok) {
      toast.success("Evolución eliminada");
      return;
    }
    setConfirmingDelete(false);
    setDeleteError(result.error);
  };

  if (editing) {
    return (
      <Card>
        <CardContent>
          <h3 className="mb-3 text-sm font-semibold">Editar evolución</h3>
          <EvolutionForm
            patientId={patientId}
            evolution={evolution}
            onDone={() => setEditing(false)}
          />
        </CardContent>
      </Card>
    );
  }

  const dateLabel = format(parseISO(evolution.evolution_date), "dd/MM/yyyy", {
    locale: es,
  });

  return (
    <Card data-testid="evolution-entry">
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="font-semibold">{dateLabel}</span>
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span
                aria-hidden
                className="size-3 rounded-full"
                style={{ backgroundColor: evolution.doctor.calendar_color }}
              />
              {evolution.doctor.full_name}
            </span>
          </div>
          {isOwn && !confirmingDelete && (
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditing(true)}
              >
                <Pencil aria-hidden /> Editar
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDeleteError(null);
                  setConfirmingDelete(true);
                }}
              >
                <Trash2 aria-hidden /> Eliminar
              </Button>
            </div>
          )}
        </div>

        <dl className="grid gap-3 sm:grid-cols-2">
          <Detail label="Pieza dental" value={evolution.tooth_number} />
          <Detail
            label="Ubicación / lesión"
            value={evolution.lesion_location}
          />
          <div className="sm:col-span-2">
            <Detail label="Tratamiento" value={evolution.treatment} />
          </div>
          <Detail
            label="Conductometría / notas de RX"
            value={evolution.rx_notes}
          />
          <Detail label="Observaciones" value={evolution.observations} />
        </dl>

        {evolution.fee !== null && (
          <p className="text-sm font-medium">
            Arancel: {formatARS(evolution.fee)}
          </p>
        )}

        {deleteError && (
          <p role="alert" className="text-sm text-destructive">
            {deleteError}
          </p>
        )}

        {confirmingDelete && (
          <div
            role="alertdialog"
            aria-label="Confirmar eliminación"
            className="flex flex-col gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3"
          >
            <p className="text-sm font-medium">
              ¿Eliminar esta evolución? El cargo asociado permanece en la cuenta
              corriente.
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
        )}
      </CardContent>
    </Card>
  );
}
