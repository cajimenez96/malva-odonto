"use client";

import { useState } from "react";
import { Plus, Wallet } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatARS } from "@/features/patients/format";
import { cn } from "@/lib/utils";

import { useAccount } from "../queries";
import type { AccountSummary, DoctorAccount, MovementItem } from "../schemas";
import {
  ChargeDialog,
  CorrectDialog,
  PaymentDialog,
  VoidDialog,
} from "./movement-dialogs";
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

function DoctorSwitcher({
  accounts,
  selectedId,
  onSelect,
}: {
  accounts: DoctorAccount[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Cuenta de la doctora"
      className="flex flex-wrap gap-1 rounded-lg bg-muted p-1"
    >
      {accounts.map(({ doctor }) => {
        const selected = doctor.id === selectedId;
        return (
          <button
            key={doctor.id}
            type="button"
            aria-pressed={selected}
            data-testid="doctor-switch"
            onClick={() => onSelect(doctor.id)}
            className={cn(
              "inline-flex min-h-9 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
              selected
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: doctor.calendar_color }}
            />
            {doctor.full_name}
          </button>
        );
      })}
    </div>
  );
}

export function AccountTab({ patientId }: { patientId: string }) {
  const { data, isPending, isError, refetch } = useAccount(patientId);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [chargeOpen, setChargeOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<MovementItem | null>(null);
  const [correctTarget, setCorrectTarget] = useState<MovementItem | null>(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);

  // An odontologa defaults to her own account; a secretaria (no own account) to the first doctor.
  const account = data
    ? (data.accounts.find(
        (a) => a.doctor.id === (selectedDoctorId ?? data.currentUser.id),
      ) ?? data.accounts[0])
    : undefined;
  const isSecretaria = data?.currentUser.role === "secretaria";
  const isOwn = !!data && account?.doctor.id === data.currentUser.id;
  const canCollect = !!account && (isSecretaria || isOwn);
  const canCharge = isOwn && !isSecretaria;
  // Only an odontologa voids, and only on her own account (the RPC enforces it too).
  const canVoid = isOwn && data?.currentUser.role === "odontologa";

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Cuenta corriente</h2>
        {canCollect && (
          <div className="flex flex-wrap gap-2">
            {canCharge && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setChargeOpen(true)}
              >
                <Plus aria-hidden /> Agregar cargo manual
              </Button>
            )}
            <Button type="button" onClick={() => setPaymentOpen(true)}>
              <Wallet aria-hidden /> Registrar pago
            </Button>
          </div>
        )}
      </div>

      {isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : isError || !account ? (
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
          <DoctorSwitcher
            accounts={data.accounts}
            selectedId={account.doctor.id}
            onSelect={setSelectedDoctorId}
          />
          {!isOwn && !isSecretaria && (
            <p
              data-testid="read-only-note"
              className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
            >
              Solo lectura — cuenta de {account.doctor.full_name}
            </p>
          )}
          <Summary summary={account.summary} />
          {account.movements.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              Todavía no hay movimientos en la cuenta de este paciente con{" "}
              {account.doctor.full_name}.
            </p>
          ) : (
            <MovementsList
              movements={account.movements}
              onVoid={canVoid ? setVoidTarget : undefined}
              onCorrect={canVoid ? setCorrectTarget : undefined}
            />
          )}
          <PaymentDialog
            patientId={patientId}
            open={paymentOpen && canCollect}
            onOpenChange={setPaymentOpen}
            doctorId={account.doctor.id}
            doctorName={account.doctor.full_name}
            registeredByName={isSecretaria ? data.currentUser.full_name : null}
          />
        </>
      )}

      <VoidDialog
        patientId={patientId}
        movement={canVoid ? voidTarget : null}
        onOpenChange={(open) => !open && setVoidTarget(null)}
      />
      <CorrectDialog
        patientId={patientId}
        movement={canVoid ? correctTarget : null}
        doctorName={account?.doctor.full_name ?? ""}
        onOpenChange={(open) => !open && setCorrectTarget(null)}
      />
      <ChargeDialog
        patientId={patientId}
        open={chargeOpen && canCharge}
        onOpenChange={setChargeOpen}
      />
    </div>
  );
}
