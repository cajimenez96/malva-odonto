"use client";

import { format, parseISO } from "date-fns";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatARS } from "@/features/patients/format";
import { cn } from "@/lib/utils";

import { PAYMENT_METHOD_LABELS, type MovementItem } from "../schemas";

const formatDate = (iso: string) => format(parseISO(iso), "dd/MM/yyyy");

function EvolutionTag({ movement }: { movement: MovementItem }) {
  if (!movement.evolution_id) return null;
  return (
    <Badge variant="outline" className="ml-2 align-middle">
      Evolución
    </Badge>
  );
}

function MethodBadge({ movement }: { movement: MovementItem }) {
  if (!movement.payment_method) return null;
  return (
    <Badge className="ml-2 bg-success-soft align-middle text-success">
      {PAYMENT_METHOD_LABELS[movement.payment_method]}
    </Badge>
  );
}

function MovementNotes({ movement }: { movement: MovementItem }) {
  if (!movement.notes) return null;
  return (
    <p className="mt-0.5 text-xs break-words whitespace-pre-line text-muted-foreground">
      {movement.notes}
    </p>
  );
}

/** Debe (cargos) and Haber (pagos) live in separate columns: never mixed (RF-17). */
export function MovementsList({ movements }: { movements: MovementItem[] }) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Concepto</TableHead>
              <TableHead className="text-right">Debe (cargo)</TableHead>
              <TableHead className="text-right">Haber (pago)</TableHead>
              <TableHead>Registrado por</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {movements.map((m) => (
              <TableRow key={m.id} data-testid="movement-row">
                <TableCell className="whitespace-nowrap">
                  {formatDate(m.movement_date)}
                </TableCell>
                <TableCell className="whitespace-normal">
                  {m.description}
                  <EvolutionTag movement={m} />
                  <MethodBadge movement={m} />
                  <MovementNotes movement={m} />
                </TableCell>
                <TableCell className="text-right font-medium whitespace-nowrap text-error">
                  {m.type === "cargo" ? formatARS(m.amount) : ""}
                </TableCell>
                <TableCell className="text-right font-medium whitespace-nowrap text-success">
                  {m.type === "pago" ? formatARS(m.amount) : ""}
                </TableCell>
                <TableCell>{m.registered_by?.full_name ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {movements.map((m) => (
          <li
            key={m.id}
            data-testid="movement-card"
            className={cn(
              "rounded-lg border border-l-4 bg-card p-3",
              m.type === "cargo" ? "border-l-error" : "border-l-success",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  {formatDate(m.movement_date)}
                </p>
                <p className="font-medium break-words">
                  {m.description}
                  <EvolutionTag movement={m} />
                </p>
                <MovementNotes movement={m} />
              </div>
              <div className="text-right whitespace-nowrap">
                <p
                  className={cn(
                    "text-xs font-medium uppercase",
                    m.type === "cargo" ? "text-error" : "text-success",
                  )}
                >
                  {m.type === "cargo" ? "Cargo (debe)" : "Pago (haber)"}
                </p>
                <p
                  className={cn(
                    "font-semibold",
                    m.type === "cargo" ? "text-error" : "text-success",
                  )}
                >
                  {formatARS(m.amount)}
                </p>
              </div>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {m.registered_by?.full_name ?? "—"}
              <MethodBadge movement={m} />
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
