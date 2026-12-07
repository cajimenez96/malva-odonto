"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addMinutes, format, startOfDay } from "date-fns";

import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { MOBILE_BREAKPOINT_QUERY } from "../config";
import type { AgendaAppointment } from "../schemas";
import { formatRangeLabel, getRange, getVisibleDays } from "../date-utils";
import { useAppointments, useDoctors, useWorkingHours } from "../queries";
import { useAgendaStore } from "../store";
import { AgendaGrid } from "./agenda-grid";
import { AgendaToolbar } from "./agenda-toolbar";
import {
  AppointmentDialog,
  type AppointmentInitialValues,
} from "./appointment-dialog";

/** Next round half-hour after `now` (e.g. 10:10 -> 10:30, 10:30 -> 11:00). */
function nextHalfHour(now: Date): Date {
  const start = startOfDay(now);
  const minutes = Math.floor((now.getTime() - start.getTime()) / 60000);
  return addMinutes(start, (Math.floor(minutes / 30) + 1) * 30);
}

function GridSkeleton() {
  return (
    <Skeleton className="h-[480px] w-full" data-testid="agenda-skeleton" />
  );
}

export function AgendaView() {
  const hydrated = useAgendaStore((s) => s.hydrated);

  // Read persisted filter after mount (skipHydration) and default to day view on mobile.
  useEffect(() => {
    let active = true;
    Promise.resolve(useAgendaStore.persist.rehydrate()).then(() => {
      if (!active) return;
      const mobile = window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches;
      useAgendaStore.setState({
        hydrated: true,
        ...(mobile ? { view: "day" as const } : {}),
      });
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <h1 className="text-2xl font-semibold">Agenda</h1>
      {hydrated ? <AgendaContent /> : <GridSkeleton />}
    </section>
  );
}

function AgendaContent() {
  const { view, date, filter, setView, setFilter, goToday, goPrev, goNext } =
    useAgendaStore();

  const days = useMemo(() => getVisibleDays(view, date), [view, date]);
  const range = useMemo(() => getRange(days), [days]);

  const { data, isPending, isError, isPlaceholderData, refetch } =
    useAppointments(range);
  const { data: doctors } = useDoctors();
  const { data: workingHours } = useWorkingHours();

  const [dialog, setDialog] = useState<{
    open: boolean;
    mode: "create" | "edit";
    initialValues: AppointmentInitialValues;
    appointmentId?: string;
    doctorId?: string;
    doctorName?: string;
    readOnly: boolean;
  }>({ open: false, mode: "create", initialValues: {}, readOnly: false });

  const openCreate = useCallback((start: Date) => {
    setDialog({
      open: true,
      mode: "create",
      readOnly: false,
      initialValues: {
        date: format(start, "yyyy-MM-dd"),
        time: format(start, "HH:mm"),
      },
    });
  }, []);

  const currentUserId = data?.currentUserId;
  const isSecretaria = data?.currentUserRole === "secretaria";
  const openEdit = useCallback(
    (appointment: AgendaAppointment) => {
      const start = new Date(appointment.start_time);
      setDialog({
        open: true,
        mode: "edit",
        appointmentId: appointment.id,
        doctorId: appointment.doctor_id,
        doctorName: appointment.doctor.full_name,
        // Secretaria manages any doctor's appointments; a doctor only her own.
        readOnly: !isSecretaria && appointment.doctor_id !== currentUserId,
        initialValues: {
          date: format(start, "yyyy-MM-dd"),
          time: format(start, "HH:mm"),
          duration_minutes: appointment.duration_minutes,
          notes: appointment.notes ?? "",
          status: appointment.status,
          patient: {
            id: appointment.patient.id,
            first_name: appointment.patient.first_name,
            last_name: appointment.patient.last_name,
            phone: appointment.patient.phone,
            dni: null,
          },
        },
      });
    },
    [currentUserId, isSecretaria],
  );

  // Grid columns are days, not doctors, so one schedule shades the grid: an odontologa sees
  // her own; a secretaria sees the union of every doctor's hours (shaded = nobody attends).
  const shadingSlots = useMemo(() => {
    if (!workingHours || !currentUserId) return [];
    return isSecretaria
      ? Object.values(workingHours).flat()
      : (workingHours[currentUserId] ?? []);
  }, [workingHours, currentUserId, isSecretaria]);

  const appointments = useMemo(() => {
    if (!data) return [];
    return filter === "mine"
      ? data.appointments.filter((a) => a.doctor_id === data.currentUserId)
      : data.appointments;
  }, [data, filter]);

  return (
    <>
      <AgendaToolbar
        view={view}
        filter={filter}
        rangeLabel={formatRangeLabel(view, date)}
        doctors={doctors ?? []}
        onViewChange={setView}
        onFilterChange={setFilter}
        onToday={goToday}
        onPrev={goPrev}
        onNext={goNext}
        onNewAppointment={() => openCreate(nextHalfHour(new Date()))}
      />
      {isError && !data ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-2 rounded-lg border bg-error-soft p-4 text-sm text-error"
        >
          No se pudieron cargar los turnos.
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : isPending ? (
        <GridSkeleton />
      ) : (
        <div
          className={cn(
            "min-w-0 transition-opacity",
            isPlaceholderData && "opacity-60",
          )}
        >
          <AgendaGrid
            view={view}
            days={days}
            appointments={appointments}
            onSlotClick={openCreate}
            onAppointmentClick={openEdit}
            shadingSlots={shadingSlots}
          />
        </div>
      )}
      <AppointmentDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        mode={dialog.mode}
        initialValues={dialog.initialValues}
        appointmentId={dialog.appointmentId}
        readOnly={dialog.readOnly}
        isSecretaria={isSecretaria}
        doctors={doctors ?? []}
        workingHours={workingHours}
        doctorId={dialog.mode === "edit" ? dialog.doctorId : currentUserId}
        doctorName={
          dialog.mode === "edit"
            ? (dialog.doctorName ?? "")
            : (data?.currentUserName ?? "")
        }
      />
    </>
  );
}
