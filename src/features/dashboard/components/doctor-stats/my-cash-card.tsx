"use client";

import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatARS } from "@/features/patients/format";

import { useMyCash } from "../../queries";
import type { PaymentTotals } from "../../schemas";
import { cashRanges } from "./calc";

const PERIODS: { key: "today" | "week" | "month"; label: string }[] = [
  { key: "today", label: "Hoy" },
  { key: "week", label: "Semana" },
  { key: "month", label: "Mes" },
];

function PeriodRow({
  label,
  totals,
}: {
  label: string;
  totals: PaymentTotals;
}) {
  return (
    <tr className="border-t">
      <th scope="row" className="py-2 pr-2 text-left font-medium">
        {label}
      </th>
      <td className="px-2 py-2 text-right tabular-nums">
        {formatARS(totals.efectivo)}
      </td>
      <td className="px-2 py-2 text-right tabular-nums">
        {formatARS(totals.transferencia)}
      </td>
      <td className="py-2 pl-2 text-right font-semibold tabular-nums">
        {formatARS(totals.total)}
      </td>
    </tr>
  );
}

export function MyCashCard({ now }: { now: Date | null }) {
  const { data, isPending, error } = useMyCash(now ? cashRanges(now) : null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mi caja</CardTitle>
        <CardDescription>
          Cobros de tu cuenta y deuda de tus pacientes
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error.message}
          </p>
        ) : isPending || !now ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <>
            <table className="w-full text-sm" data-testid="cash-table">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="pr-2 text-left font-normal" />
                  <th className="px-2 text-right font-normal">Efectivo</th>
                  <th className="px-2 text-right font-normal">Transferencia</th>
                  <th className="pl-2 text-right font-normal">Total</th>
                </tr>
              </thead>
              <tbody>
                {PERIODS.map(({ key, label }) => (
                  <PeriodRow key={key} label={label} totals={data[key]} />
                ))}
              </tbody>
            </table>
            <div className="rounded-lg border p-3" data-testid="total-debt">
              <p className="text-xs text-muted-foreground">
                Deuda total de tus pacientes
              </p>
              <p className="text-xl font-semibold tabular-nums">
                {formatARS(data.totalDebt)}
              </p>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Quienes más deben</p>
              {data.topDebtors.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No hay pacientes con deuda
                </p>
              ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                  {data.topDebtors.map((d) => (
                    <li
                      key={d.patient_id}
                      className="flex items-center gap-3 px-3 py-2"
                    >
                      <Link
                        href={`/pacientes/${d.patient_id}`}
                        className="min-w-0 flex-1 truncate font-medium hover:underline"
                      >
                        {d.last_name}, {d.first_name}
                      </Link>
                      <span className="font-semibold tabular-nums">
                        {formatARS(d.balance)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
