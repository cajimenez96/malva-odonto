"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { addDays, format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";

import { NETWORK_ERROR } from "@/lib/action-result";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AttendedDialog,
  type AttendedTarget,
} from "@/features/agenda/components/attended-dialog";
import { StatusChip } from "@/features/agenda/components/status-chip";
import {
  useCheckAppointmentEvolution,
  useUpdateAppointment,
} from "@/features/agenda/queries";
import type { AppointmentStatus } from "@/features/agenda/schemas";

import { dashboardKeys, useMyDay, useUnclosedAppointments } from "../queries";
import type { DashboardAppointment } from "../schemas";
import { CheckupsCard } from "./checkups-card";
import { MyCashCard } from "./doctor-stats/my-cash-card";
import { MyMonthCard } from "./doctor-stats/my-month-card";

type CloseStatus = Extract<
  AppointmentStatus,
  "atendido" | "ausente" | "cancelado"
>;

const CLOSE_ACTIONS: { status: CloseStatus; label: string }[] = [
  { status: "atendido", label: "Atendido" },
  { status: "ausente", label: "Ausente" },
  { status: "cancelado", label: "Cancelado" },
];

const CLOSE_TOAST: Record<CloseStatus, string> = {
  atendido: "Turno marcado como atendido",
  ausente: "Turno marcado como ausente",
  cancelado: "Turno cancelado",
};

/** Browser-local "now", refreshed every minute; null until mounted (avoids SSR/client mismatch). */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // Deferred so the first client render matches the server render (null).
    const first = setTimeout(() => setNow(new Date()), 0);
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return now;
}

/**
 * Closes an appointment reusing the agenda's update mutation. "Atendido" then offers the
 * MAL-21 "Registrar atención" dialog (once per appointment, like the agenda does).
 */
function useCloseAppointment(onAttended: (target: AttendedTarget) => void) {
  const queryClient = useQueryClient();
  const update = useUpdateAppointment();
  const checkEvolution = useCheckAppointmentEvolution();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const close = async (
    appointment: DashboardAppointment,
    status: CloseStatus,
  ) => {
    setPendingId(appointment.id);
    try {
      const result = await update.mutateAsync({
        id: appointment.id,
        payload: {
          start_time: appointment.start_time,
          duration_minutes: appointment.duration_minutes,
          notes: appointment.notes ?? "",
          status,
        },
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(CLOSE_TOAST[status]);
      await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      if (status === "atendido") {
        const link = await checkEvolution.mutateAsync(appointment.id);
        if (link.ok && !link.data.linked) {
          onAttended({
            appointmentId: appointment.id,
            patient: appointment.patient,
            date: format(new Date(appointment.start_time), "yyyy-MM-dd"),
          });
        }
      }
    } catch {
      // A rejected mutation (e.g. lost connection) must not fail silently.
      toast.error(NETWORK_ERROR);
    } finally {
      setPendingId(null);
    }
  };

  return { close, pendingId };
}

function patientName(a: DashboardAppointment) {
  return `${a.patient.last_name}, ${a.patient.first_name}`;
}

function PatientLink({ appointment }: { appointment: DashboardAppointment }) {
  return (
    <Link
      href={`/pacientes/${appointment.patient_id}`}
      className="truncate font-medium hover:underline"
    >
      {patientName(appointment)}
    </Link>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <Skeleton className="h-14 w-full" />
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

function MyDayCard({
  now,
  onClose,
  pendingId,
}: {
  now: Date | null;
  onClose: (a: DashboardAppointment, status: CloseStatus) => void;
  pendingId: string | null;
}) {
  const range = now
    ? {
        from: startOfDay(now).toISOString(),
        to: addDays(startOfDay(now), 1).toISOString(),
      }
    : null;
  const { data, isPending, error } = useMyDay(range);

  const next =
    now && data
      ? data.find(
          (a) =>
            new Date(a.start_time) >= now &&
            (a.status === "pendiente" || a.status === "confirmado"),
        )
      : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mi día</CardTitle>
        <CardDescription>
          {now ? format(now, "EEEE d 'de' MMMM", { locale: es }) : " "}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {error ? (
          <ErrorMessage message={error.message} />
        ) : isPending || !now ? (
          <ListSkeleton />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tenés turnos hoy</p>
        ) : (
          <>
            {next ? (
              <div
                className="rounded-lg border border-primary bg-primary/5 p-3"
                data-testid="next-appointment"
              >
                <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                  Próximo turno
                </p>
                <p className="text-lg font-semibold">
                  {format(new Date(next.start_time), "HH:mm")}
                </p>
                <PatientLink appointment={next} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No te quedan turnos por atender hoy
              </p>
            )}
            <ul className="flex flex-col divide-y rounded-lg border">
              {data.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2"
                >
                  <span className="w-12 shrink-0 font-semibold tabular-nums">
                    {format(new Date(a.start_time), "HH:mm")}
                  </span>
                  <span className="flex min-w-0 flex-1 items-center">
                    <PatientLink appointment={a} />
                  </span>
                  <StatusChip status={a.status} />
                  {a.status === "pendiente" || a.status === "confirmado" ? (
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={pendingId === a.id}
                      onClick={() => onClose(a, "atendido")}
                    >
                      Atendido
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function UnclosedCard({
  now,
  onClose,
  pendingId,
}: {
  now: Date | null;
  onClose: (a: DashboardAppointment, status: CloseStatus) => void;
  pendingId: string | null;
}) {
  const input = now ? { before: startOfDay(now).toISOString() } : null;
  const { data, isPending, error } = useUnclosedAppointments(input);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Turnos sin cerrar</CardTitle>
        <CardDescription>
          Turnos de días anteriores que siguen pendientes o confirmados
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorMessage message={error.message} />
        ) : isPending || !now ? (
          <ListSkeleton />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay turnos sin cerrar
          </p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {data.map((a) => (
              <li key={a.id} className="flex flex-col gap-2 px-3 py-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex min-w-0 flex-1 items-center">
                    <PatientLink appointment={a} />
                  </span>
                  <StatusChip status={a.status} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {format(new Date(a.start_time), "EEE d MMM · HH:mm", {
                    locale: es,
                  })}
                </p>
                <div className="flex flex-wrap gap-2">
                  {CLOSE_ACTIONS.map(({ status, label }) => (
                    <Button
                      key={status}
                      size="xs"
                      variant="outline"
                      disabled={pendingId === a.id}
                      onClick={() => onClose(a, status)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Odontologa home panel: "Mi día", "Turnos sin cerrar", "Controles pendientes", "Mi caja" and "Mi mes". */
export function DoctorDashboard({ firstName }: { firstName: string }) {
  const now = useNow();
  const [attended, setAttended] = useState<AttendedTarget | null>(null);
  const [attendedOpen, setAttendedOpen] = useState(false);
  const { close, pendingId } = useCloseAppointment((target) => {
    setAttended(target);
    setAttendedOpen(true);
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Hola, {firstName}</h1>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MyDayCard now={now} onClose={close} pendingId={pendingId} />
        <UnclosedCard now={now} onClose={close} pendingId={pendingId} />
        <CheckupsCard now={now} showDoctor={false} />
        <MyCashCard now={now} />
        <MyMonthCard now={now} />
      </div>
      <AttendedDialog
        target={attended}
        open={attendedOpen}
        onOpenChange={setAttendedOpen}
      />
    </div>
  );
}
