"use client";

import { format, parseISO } from "date-fns";
import { Ban, Pencil } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

function VoidedInfo({ movement }: { movement: MovementItem }) {
  if (!movement.voided_at) return null;
  const who = movement.voided_by?.full_name;
  return (
    <div
      data-testid="void-info"
      className="mt-1 text-xs break-words text-muted-foreground"
    >
      <Badge variant="outline" className="mr-2 align-middle">
        Anulado
      </Badge>
      <span>Motivo: {movement.void_reason}</span>
      <span>
        {" "}
        · {who ? `${who}, ` : ""}
        {format(parseISO(movement.voided_at), "dd/MM/yyyy HH:mm")}
      </span>
    </div>
  );
}

function VoidButton({
  movement,
  onVoid,
}: {
  movement: MovementItem;
  onVoid?: (movement: MovementItem) => void;
}) {
  if (!onVoid || movement.voided_at) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-testid="void-movement"
      onClick={() => onVoid(movement)}
    >
      <Ban aria-hidden /> Anular
    </Button>
  );
}

function CorrectButton({
  movement,
  onCorrect,
}: {
  movement: MovementItem;
  onCorrect?: (movement: MovementItem) => void;
}) {
  if (!onCorrect || movement.voided_at) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-testid="correct-movement"
      onClick={() => onCorrect(movement)}
    >
      <Pencil aria-hidden /> Corregir
    </Button>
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
export function MovementsList({
  movements,
  onVoid,
  onCorrect,
}: {
  movements: MovementItem[];
  /** Present only when the viewer may void (an odontologa on her own account). */
  onVoid?: (movement: MovementItem) => void;
  /** Present under the same condition as `onVoid`. */
  onCorrect?: (movement: MovementItem) => void;
}) {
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
              {(onVoid || onCorrect) && <TableHead className="w-px" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {movements.map((m) => (
              <TableRow
                key={m.id}
                data-testid="movement-row"
                data-voided={m.voided_at ? "true" : undefined}
                className={cn(m.voided_at && "text-muted-foreground")}
              >
                <TableCell className="whitespace-nowrap">
                  {formatDate(m.movement_date)}
                </TableCell>
                <TableCell className="whitespace-normal">
                  {m.description}
                  <EvolutionTag movement={m} />
                  <MethodBadge movement={m} />
                  <MovementNotes movement={m} />
                  <VoidedInfo movement={m} />
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-medium whitespace-nowrap text-error",
                    m.voided_at && "text-muted-foreground line-through",
                  )}
                >
                  {m.type === "cargo" ? formatARS(m.amount) : ""}
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-medium whitespace-nowrap text-success",
                    m.voided_at && "text-muted-foreground line-through",
                  )}
                >
                  {m.type === "pago" ? formatARS(m.amount) : ""}
                </TableCell>
                <TableCell>{m.registered_by?.full_name ?? "—"}</TableCell>
                {(onVoid || onCorrect) && (
                  <TableCell className="whitespace-nowrap">
                    <CorrectButton movement={m} onCorrect={onCorrect} />
                    <VoidButton movement={m} onVoid={onVoid} />
                  </TableCell>
                )}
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
            data-voided={m.voided_at ? "true" : undefined}
            className={cn(
              "rounded-lg border border-l-4 bg-card p-3",
              m.voided_at
                ? "border-l-muted-foreground text-muted-foreground"
                : m.type === "cargo"
                  ? "border-l-error"
                  : "border-l-success",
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
                <VoidedInfo movement={m} />
              </div>
              <div className="text-right whitespace-nowrap">
                <p
                  className={cn(
                    "text-xs font-medium uppercase",
                    m.voided_at
                      ? "text-muted-foreground"
                      : m.type === "cargo"
                        ? "text-error"
                        : "text-success",
                  )}
                >
                  {m.type === "cargo" ? "Cargo (debe)" : "Pago (haber)"}
                </p>
                <p
                  className={cn(
                    "font-semibold",
                    m.voided_at
                      ? "text-muted-foreground line-through"
                      : m.type === "cargo"
                        ? "text-error"
                        : "text-success",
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
            <CorrectButton movement={m} onCorrect={onCorrect} />
            <VoidButton movement={m} onVoid={onVoid} />
          </li>
        ))}
      </ul>
    </>
  );
}
