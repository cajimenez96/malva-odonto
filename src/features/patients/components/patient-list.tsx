"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { formatFullName } from "../format";
import { usePatients } from "../queries";
import { DoctorBalanceBadges } from "./balance-badge";

export function PatientList({ search }: { search: string }) {
  const { data, isPending, isError, refetch } = usePatients(search);
  const router = useRouter();

  if (isPending) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="rounded-lg bg-error-soft p-4 text-sm text-error"
      >
        No se pudo cargar el listado de pacientes.{" "}
        <button type="button" className="underline" onClick={() => refetch()}>
          Reintentar
        </button>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-muted-foreground">
        No se encontraron pacientes
      </p>
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Paciente</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead>Obra social</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="w-10">
                <span className="sr-only">Abrir ficha</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((p) => (
              <TableRow
                key={p.id}
                className="cursor-pointer"
                onClick={() => router.push(`/pacientes/${p.id}`)}
              >
                <TableCell>
                  <Link
                    href={`/pacientes/${p.id}`}
                    className="font-medium hover:underline focus-visible:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {formatFullName(p)}
                  </Link>
                </TableCell>
                <TableCell>{p.phone}</TableCell>
                <TableCell>{p.health_insurance ?? "—"}</TableCell>
                <TableCell>
                  <DoctorBalanceBadges
                    balances={p.balances}
                    className="justify-end"
                  />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <ChevronRight className="size-4" aria-hidden="true" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="flex flex-col gap-2 md:hidden">
        {data.map((p) => (
          <li key={p.id}>
            <Link
              href={`/pacientes/${p.id}`}
              className="flex items-center gap-2 rounded-lg border bg-card p-4"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-medium">{formatFullName(p)}</span>
                <span className="text-sm text-muted-foreground">{p.phone}</span>
                {p.health_insurance && (
                  <span className="text-sm text-muted-foreground">
                    {p.health_insurance}
                  </span>
                )}
                <span className="mt-1">
                  <DoctorBalanceBadges balances={p.balances} />
                </span>
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
