"use client";

import { useState } from "react";
import { Plus, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatARS } from "@/features/patients/format";
import { cn } from "@/lib/utils";

import { useAccount } from "../queries";
import type { AccountSummary } from "../schemas";
import { ChargeDialog, PaymentDialog } from "./movement-dialogs";
import { MovementsList } from "./movements-list";

function SummaryCard({
  label,
  value,
  className,
  testId,
}: {
  label: string;
  value: string;
  className?: string;
  testId: string;
}) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p
          data-testid={testId}
          className={cn("text-xl font-semibold", className)}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function balanceDisplay(balance: number) {
  if (balance > 0) {
    return { text: `Debe ${formatARS(balance)}`, className: "text-error" };
  }
  if (balance < 0) {
    return {
      text: `Saldo a favor ${formatARS(Math.abs(balance))}`,
      className: "text-info",
    };
  }
  return { text: "Al día", className: "text-success" };
}

function Summary({ summary }: { summary: AccountSummary }) {
  const balance = balanceDisplay(summary.balance);
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <SummaryCard
        label="Total cargos"
        value={formatARS(summary.totalCharges)}
        testId="total-charges"
      />
      <SummaryCard
        label="Total pagos"
        value={formatARS(summary.totalPayments)}
        testId="total-payments"
      />
      <SummaryCard
        label="Saldo actual"
        value={balance.text}
        className={balance.className}
        testId="current-balance"
      />
    </div>
  );
}

export function AccountTab({ patientId }: { patientId: string }) {
  const { data, isPending, isError, refetch } = useAccount(patientId);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [chargeOpen, setChargeOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Cuenta corriente</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setChargeOpen(true)}
          >
            <Plus aria-hidden /> Agregar cargo manual
          </Button>
          <Button type="button" onClick={() => setPaymentOpen(true)}>
            <Wallet aria-hidden /> Registrar pago
          </Button>
        </div>
      </div>

      {isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">
            No se pudo cargar la cuenta corriente.
          </p>
          <Button type="button" variant="outline" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <>
          <Summary summary={data.summary} />
          {data.movements.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              Todavía no hay movimientos en la cuenta de este paciente.
            </p>
          ) : (
            <MovementsList movements={data.movements} />
          )}
          <PaymentDialog
            patientId={patientId}
            open={paymentOpen}
            onOpenChange={setPaymentOpen}
            doctorName={data.currentUser.full_name}
          />
        </>
      )}

      <ChargeDialog
        patientId={patientId}
        open={chargeOpen}
        onOpenChange={setChargeOpen}
      />
    </div>
  );
}
