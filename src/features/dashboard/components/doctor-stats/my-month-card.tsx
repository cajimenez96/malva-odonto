"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { useMyMonth } from "../../queries";
import { absencePercent, monthRange, occupancyPercent } from "./calc";

const percent = (value: number | null) =>
  value === null ? "—" : `${Math.round(value)}%`;

function Stat({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId: string;
}) {
  return (
    <div className="rounded-lg border p-3" data-testid={testId}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export function MyMonthCard({ now }: { now: Date | null }) {
  const { data, isPending, error } = useMyMonth(now ? monthRange(now) : null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mi mes</CardTitle>
        <CardDescription>
          {now ? format(now, "MMMM yyyy", { locale: es }) : " "}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error.message}
          </p>
        ) : isPending || !now ? (
          <div className="grid grid-cols-2 gap-3" aria-busy="true">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Stat
              testId="stat-attended"
              label="Turnos atendidos"
              value={String(data.attended)}
            />
            <Stat
              testId="stat-absence"
              label="Ausencias"
              value={percent(absencePercent(data.attended, data.absent))}
            />
            <Stat
              testId="stat-new-patients"
              label="Pacientes nuevos"
              value={String(data.newPatients)}
            />
            <Stat
              testId="stat-occupancy"
              label="Ocupación"
              value={
                data.workingMinutes
                  ? percent(
                      occupancyPercent(data.bookedMinutes, data.workingMinutes),
                    )
                  : "Sin horario cargado"
              }
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
