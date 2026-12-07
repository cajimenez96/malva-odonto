"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { addDays, format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";

import { NETWORK_ERROR } from "@/lib/action-result";

import { Button } from "@/components/ui/button";
import { WhatsappReminderButton } from "@/components/whatsapp-reminder-button";
import { appointmentReminderMessage } from "@/lib/whatsapp";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { doctorTitle } from "@/features/agenda/working-hours";
import { StatusChip } from "@/features/agenda/components/status-chip";
import { useUpdateAppointment } from "@/features/agenda/queries";
import { PAYMENT_METHOD_LABELS } from "@/features/billing/schemas";
import { formatARS } from "@/features/patients/format";

import { CheckupsCard } from "../../components/checkups-card";
import {
  secretaryKeys,
  useDebtors,
  useMyPaymentsToday,
  useTodayAppointments,
  useTomorrowPending,
} from "../queries";
import type { SecretaryAppointment } from "../schemas";

/** Browser-local "now"; null until mounted (avoids SSR/client mismatch). */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(new Date()), 0);
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return now;
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}

function ErrorMessage({ message }: { message: string }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

function PatientLink({
  id,
  first_name,
  last_name,
}: {
  id: string;
  first_name: string;
  last_name: string;
}) {
  return (
    <Link
      href={`/pacientes/${id}`}
      className="truncate font-medium hover:underline"
    >
      {last_name}, {first_name}
    </Link>
  );
}

function ColorDot({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: color }}
    />
  );
}

function TodayCard({ now }: { now: Date | null }) {
  const range = now
    ? {
        from: startOfDay(now).toISOString(),
        to: addDays(startOfDay(now), 1).toISOString(),
      }
    : null;
  const { data, isPending, error } = useTodayAppointments(range);

  const groups = new Map<string, SecretaryAppointment[]>();
  for (const a of data ?? []) {
    const list = groups.get(a.doctor.id) ?? [];
    list.push(a);
    groups.set(a.doctor.id, list);
  }
  const sorted = [...groups.values()].sort((x, y) =>
    x[0].doctor.full_name.localeCompare(y[0].doctor.full_name, "es"),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Turnos de hoy</CardTitle>
        <CardDescription>
          {now ? format(now, "EEEE d 'de' MMMM", { locale: es }) : " "}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? (
          <ErrorMessage message={error.message} />
        ) : isPending || !now ? (
          <ListSkeleton />
        ) : sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay turnos hoy</p>
        ) : (
          sorted.map((appointments) => {
            const doctor = appointments[0].doctor;
            return (
              <section key={doctor.id} className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <ColorDot color={doctor.calendar_color} />
                  {doctor.full_name}
                </h3>
                <ul className="flex flex-col divide-y rounded-lg border">
                  {appointments.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2"
                    >
                      <span className="w-12 shrink-0 font-semibold tabular-nums">
                        {format(new Date(a.start_time), "HH:mm")}
                      </span>
                      <span className="flex min-w-0 flex-1 items-center">
                        <PatientLink {...a.patient} id={a.patient_id} />
                      </span>
                      <StatusChip status={a.status} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}

function TomorrowCard({ now }: { now: Date | null }) {
  const queryClient = useQueryClient();
  const update = useUpdateAppointment();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const range = now
    ? {
        from: addDays(startOfDay(now), 1).toISOString(),
        to: addDays(startOfDay(now), 2).toISOString(),
      }
    : null;
  const { data, isPending, error } = useTomorrowPending(range);

  const confirm = async (a: SecretaryAppointment) => {
    setPendingId(a.id);
    try {
      const result = await update.mutateAsync({
        id: a.id,
        payload: {
          start_time: a.start_time,
          duration_minutes: a.duration_minutes,
          notes: a.notes ?? "",
          status: "confirmado",
        },
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Turno confirmado");
      await queryClient.invalidateQueries({ queryKey: secretaryKeys.all });
    } catch {
      // A rejected mutation (e.g. lost connection) must not fail silently.
      toast.error(NETWORK_ERROR);
    } finally {
      setPendingId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mañana sin confirmar</CardTitle>
        <CardDescription>
          Turnos de mañana que siguen pendientes
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorMessage message={error.message} />
        ) : isPending || !now ? (
          <ListSkeleton />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay turnos de mañana sin confirmar
          </p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {data.map((a) => (
              <li key={a.id} className="flex flex-col gap-2 px-3 py-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="w-12 shrink-0 font-semibold tabular-nums">
                    {format(new Date(a.start_time), "HH:mm")}
                  </span>
                  <span className="flex min-w-0 flex-1 items-center">
                    <PatientLink {...a.patient} id={a.patient_id} />
                  </span>
                </div>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ColorDot color={a.doctor.calendar_color} />
                  {a.doctor.full_name}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={`tel:${a.patient.phone.replace(/[^\d+]/g, "")}`}
                    className="text-sm underline"
                  >
                    {a.patient.phone}
                  </a>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={pendingId === a.id}
                    onClick={() => confirm(a)}
                  >
                    Confirmar
                  </Button>
                  <WhatsappReminderButton
                    phone={a.patient.phone}
                    message={appointmentReminderMessage({
                      patientFirstName: a.patient.first_name,
                      doctorName: doctorTitle(a.doctor.full_name),
                      startsAt: new Date(a.start_time),
                    })}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function PaymentsCard({ now }: { now: Date | null }) {
  const range = now
    ? {
        from: startOfDay(now).toISOString(),
        to: addDays(startOfDay(now), 1).toISOString(),
      }
    : null;
  const { data, isPending, error } = useMyPaymentsToday(range);
  const total = (data ?? []).reduce((sum, p) => sum + p.amount, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pagos que registré hoy</CardTitle>
        {data && data.length > 0 ? (
          <CardDescription data-testid="payments-total">
            Total: {formatARS(total)}
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorMessage message={error.message} />
        ) : isPending || !now ? (
          <ListSkeleton />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Todavía no registraste pagos hoy
          </p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {data.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <PatientLink {...p.patient} />
                  <span className="text-sm text-muted-foreground">
                    {p.doctor.full_name} ·{" "}
                    {PAYMENT_METHOD_LABELS[p.payment_method]}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">
                  {formatARS(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DebtorsCard() {
  const { data, isPending, error } = useDebtors();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pacientes con deuda</CardTitle>
        <CardDescription>Las 10 deudas más altas</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorMessage message={error.message} />
        ) : isPending ? (
          <ListSkeleton />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay pacientes con deuda
          </p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {data.map((d) => (
              <li
                key={`${d.patient.id}-${d.doctor.id}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <PatientLink {...d.patient} />
                  <span className="text-sm text-muted-foreground">
                    {d.doctor.full_name}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">
                  {formatARS(d.balance)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Secretaria home panel. */
export function SecretaryDashboard({ firstName }: { firstName: string }) {
  const now = useNow();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Hola, {firstName}</h1>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TodayCard now={now} />
        <TomorrowCard now={now} />
        <PaymentsCard now={now} />
        <DebtorsCard />
        <CheckupsCard now={now} showDoctor />
      </div>
    </div>
  );
}
