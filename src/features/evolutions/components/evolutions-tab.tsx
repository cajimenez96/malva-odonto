"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { PatientFilesGallery } from "@/features/files/components/patient-files-gallery";

import { useEvolutions } from "../queries";
import { EvolutionEntry } from "./evolution-entry";
import { EvolutionForm } from "./evolution-form";

export function EvolutionsTab({ patientId }: { patientId: string }) {
  const { data, isPending, isError, refetch } = useEvolutions(patientId);
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-4 pt-2">
      <PatientFilesGallery patientId={patientId} />

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Evoluciones clínicas</h2>
        {!creating && (
          <Button type="button" onClick={() => setCreating(true)}>
            <Plus aria-hidden /> Nueva evolución
          </Button>
        )}
      </div>

      {creating && (
        <Card>
          <CardContent>
            <h3 className="mb-3 text-sm font-semibold">Nueva evolución</h3>
            <EvolutionForm
              patientId={patientId}
              onDone={() => setCreating(false)}
            />
          </CardContent>
        </Card>
      )}

      {isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">
            No se pudieron cargar las evoluciones.
          </p>
          <Button type="button" variant="outline" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : data.evolutions.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          Todavía no hay evoluciones registradas para este paciente.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {data.evolutions.map((evolution) => (
            <EvolutionEntry
              key={evolution.id}
              evolution={evolution}
              patientId={patientId}
              isOwn={evolution.doctor_id === data.currentUserId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
