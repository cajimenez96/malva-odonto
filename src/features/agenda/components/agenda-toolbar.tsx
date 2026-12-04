"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { AgendaDoctor, AgendaFilter, AgendaView } from "../schemas";

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border bg-card p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 rounded-md px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            value === o.value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-primary-soft hover:text-primary",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AgendaToolbar({
  view,
  filter,
  rangeLabel,
  doctors,
  onViewChange,
  onFilterChange,
  onToday,
  onPrev,
  onNext,
  onNewAppointment,
}: {
  view: AgendaView;
  filter: AgendaFilter;
  rangeLabel: string;
  doctors: AgendaDoctor[];
  onViewChange: (view: AgendaView) => void;
  onFilterChange: (filter: AgendaFilter) => void;
  onToday: () => void;
  onPrev: () => void;
  onNext: () => void;
  onNewAppointment: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onToday}>
          Hoy
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onPrev}
          aria-label={view === "day" ? "Día anterior" : "Semana anterior"}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onNext}
          aria-label={view === "day" ? "Día siguiente" : "Semana siguiente"}
        >
          <ChevronRight />
        </Button>
        <h2
          className="min-w-0 flex-1 text-base font-semibold first-letter:uppercase sm:text-lg"
          aria-live="polite"
          data-testid="range-label"
        >
          {rangeLabel}
        </h2>
        <Button size="sm" onClick={onNewAppointment}>
          <Plus data-icon="inline-start" />
          Nuevo turno
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Vista"
          value={view}
          onChange={onViewChange}
          options={[
            { value: "day", label: "Día" },
            { value: "week", label: "Semana" },
          ]}
        />
        <Segmented
          label="Filtro de doctoras"
          value={filter}
          onChange={onFilterChange}
          options={[
            { value: "all", label: "Todas las doctoras" },
            { value: "mine", label: "Mis turnos" },
          ]}
        />
        {doctors.length > 0 ? (
          <ul
            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:ml-auto"
            aria-label="Referencias de color"
          >
            {doctors.map((d) => (
              <li key={d.id} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-3 rounded-sm"
                  style={{ backgroundColor: d.calendar_color }}
                />
                {d.full_name}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
