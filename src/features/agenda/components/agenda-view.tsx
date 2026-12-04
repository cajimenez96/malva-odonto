"use client";

import { useEffect, useMemo } from "react";
import { toast } from "sonner";

import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { MOBILE_BREAKPOINT_QUERY } from "../config";
import { formatRangeLabel, getRange, getVisibleDays } from "../date-utils";
import { useAppointments, useDoctors } from "../queries";
import { useAgendaStore } from "../store";
import { AgendaGrid } from "./agenda-grid";
import { AgendaToolbar } from "./agenda-toolbar";

// Extension points for MAL-10 (create) and MAL-11 (view/edit): replace these handlers.
function handleSlotClick() {
  toast.info("Próximamente: crear turnos");
}
function handleAppointmentClick() {
  toast.info("Próximamente: detalle del turno");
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
            onSlotClick={handleSlotClick}
            onAppointmentClick={handleAppointmentClick}
          />
        </div>
      )}
    </>
  );
}
