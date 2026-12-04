"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { useOdontogram, useSaveOdontogram } from "../queries";
import {
  ADULT_QUADRANTS,
  normalizeOdontogram,
  odontogramDataSchema,
  TEMPORARY_QUADRANTS,
} from "../schemas";
import { useOdontogramStore, type Tool } from "../store";
import { useState } from "react";
import { FACE_COLORS, Tooth } from "./tooth";

const TOOLS: { value: Tool; label: string; swatch?: string }[] = [
  { value: "caries", label: "Caries", swatch: FACE_COLORS.caries },
  {
    value: "restauracion",
    label: "Restauración",
    swatch: FACE_COLORS.restauracion,
  },
  { value: "sellador", label: "Sellador", swatch: FACE_COLORS.sellador },
  { value: "extraccion_indicada", label: "Extracción indicada" },
  { value: "ausente", label: "Ausente" },
  { value: "conducto", label: "Conducto" },
  { value: "corona", label: "Corona" },
  { value: "implante", label: "Implante" },
  { value: "borrar", label: "Borrar" },
];

function Quadrants({ rows }: { rows: readonly (readonly number[])[] }) {
  const draft = useOdontogramStore((s) => s.draft);
  const tool = useOdontogramStore((s) => s.tool);
  const applyToFace = useOdontogramStore((s) => s.applyToFace);
  const clearTooth = useOdontogramStore((s) => s.clearTooth);

  const renderRow = (left: readonly number[], right: readonly number[]) => (
    <div className="flex items-start gap-3">
      {[left, right].map((quadrant, i) => (
        <div key={i} className="flex gap-1">
          {quadrant.map((n) => (
            <Tooth
              key={n}
              number={n}
              state={draft[String(n)]}
              canClear={tool === "borrar"}
              onFaceClick={applyToFace}
              onClear={clearTooth}
            />
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex w-max flex-col gap-4">
      {renderRow(rows[0], rows[1])}
      <div className="h-px bg-border" aria-hidden />
      {renderRow(rows[2], rows[3])}
    </div>
  );
}

export function Odontogram({ patientId }: { patientId: string }) {
  const { data, isPending, isError, error, refetch } = useOdontogram(patientId);
  const save = useSaveOdontogram(patientId);
  const [temporary, setTemporary] = useState(false);

  const tool = useOdontogramStore((s) => s.tool);
  const setTool = useOdontogramStore((s) => s.setTool);
  const dirty = useOdontogramStore((s) => s.dirty);
  const draft = useOdontogramStore((s) => s.draft);
  const storePatientId = useOdontogramStore((s) => s.patientId);
  const load = useOdontogramStore((s) => s.load);
  const markSaved = useOdontogramStore((s) => s.markSaved);
  const discard = useOdontogramStore((s) => s.discard);

  useEffect(() => {
    if (data) load(patientId, data.teethData);
  }, [data, patientId, load]);

  if (isPending || (data && storePatientId !== patientId)) {
    return <Skeleton className="h-72 w-full" />;
  }
  if (isError) {
    return (
      <div className="flex flex-col items-start gap-3" role="alert">
        <p className="text-destructive">{error.message}</p>
        <Button variant="outline" onClick={() => refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  async function onSave() {
    const normalized = normalizeOdontogram(draft);
    const parsed = odontogramDataSchema.safeParse(normalized);
    if (!parsed.success) {
      toast.error("El odontograma contiene datos inválidos");
      return;
    }
    const result = await save.mutateAsync(normalized).catch(() => null);
    if (result?.ok) {
      markSaved(result.data.teethData);
      toast.success("Odontograma guardado");
    } else {
      toast.error(result?.error ?? "No se pudo guardar el odontograma");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        role="toolbar"
        aria-label="Herramientas del odontograma"
        className="flex flex-wrap gap-2"
      >
        {TOOLS.map((t) => (
          <Button
            key={t.value}
            type="button"
            size="sm"
            variant={tool === t.value ? "default" : "outline"}
            aria-pressed={tool === t.value}
            onClick={() => setTool(t.value)}
          >
            {t.swatch && (
              <span
                aria-hidden
                className="size-3 rounded-sm border border-white/60"
                style={{ backgroundColor: t.swatch }}
              />
            )}
            {t.label}
          </Button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        {tool === "borrar"
          ? "Borrar: clic en una cara limpia esa cara; clic en el número de la pieza la limpia por completo."
          : "Elegí una herramienta y hacé clic en una cara de la pieza. Volvé a hacer clic con la misma herramienta para quitar la marca."}
      </p>

      <div className="overflow-x-auto rounded-lg border bg-card p-4">
        <div className="mx-auto w-max">
          <Quadrants rows={temporary ? TEMPORARY_QUADRANTS : ADULT_QUADRANTS} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="font-medium">Leyenda:</span>
        <LegendSwatch color={FACE_COLORS.caries} label="Caries" />
        <LegendSwatch color={FACE_COLORS.restauracion} label="Restauración" />
        <LegendSwatch color={FACE_COLORS.sellador} label="Sellador" />
        <span className="text-muted-foreground">
          X roja: extracción · Línea gris punteada: ausente · Línea vertical:
          conducto · Círculo: corona · Líneas tipo tornillo: implante
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={temporary}
          onClick={() => setTemporary((v) => !v)}
        >
          Dentición temporaria
        </Button>
        <div className="flex-1" />
        {dirty && (
          <span
            className="text-sm font-medium text-secondary-accent"
            role="status"
          >
            Cambios sin guardar
          </span>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || save.isPending}
          onClick={discard}
        >
          Descartar
        </Button>
        <Button
          type="button"
          disabled={!dirty || save.isPending}
          onClick={onSave}
        >
          {save.isPending ? "Guardando…" : "Guardar cambios"}
        </Button>
      </div>

      <p className={cn("text-sm text-muted-foreground")}>
        {data?.updatedAt
          ? `Última actualización: ${format(new Date(data.updatedAt), "d 'de' MMMM yyyy, HH:mm", { locale: es })}${
              data.updatedByName ? ` por ${data.updatedByName}` : ""
            }`
          : "Sin registros guardados todavía."}
      </p>
    </div>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className="size-3.5 rounded-sm border"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}
