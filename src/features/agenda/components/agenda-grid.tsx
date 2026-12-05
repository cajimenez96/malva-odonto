"use client";

import { useSyncExternalStore } from "react";
import { differenceInMinutes, format, isToday } from "date-fns";
import { es } from "date-fns/locale";

import { cn } from "@/lib/utils";

import {
  AGENDA_END_HOUR,
  AGENDA_START_HOUR,
  ROW_HEIGHT,
  SLOT_COUNT,
  SLOT_MINUTES,
  TIME_COLUMN_WIDTH,
  WEEK_COLUMN_MIN_WIDTH,
} from "../config";
import { dayKey } from "../date-utils";
import { layoutDayAppointments } from "../layout";
import type {
  AgendaAppointment,
  AgendaView,
  WorkingHoursSlot,
} from "../schemas";
import { getOutsideRanges } from "../working-hours";
import { AppointmentBlock } from "./appointment-block";

const MINUTE_MS = 60_000;

function subscribeMinute(callback: () => void) {
  const id = setInterval(callback, MINUTE_MS);
  return () => clearInterval(id);
}
const getMinuteSnapshot = () => Math.floor(Date.now() / MINUTE_MS);
const getServerMinuteSnapshot = () => 0;

/** Minute-resolution "now" (client only; the grid is only rendered after mount). */
function useNowMinute() {
  const minute = useSyncExternalStore(
    subscribeMinute,
    getMinuteSnapshot,
    getServerMinuteSnapshot,
  );
  return new Date(minute * MINUTE_MS);
}

const slotTimes = Array.from({ length: SLOT_COUNT }, (_, i) => {
  const total = AGENDA_START_HOUR * 60 + i * SLOT_MINUTES;
  return { hour: Math.floor(total / 60), minute: total % 60 };
});
const hourLabels = slotTimes.filter((t) => t.minute === 0);

export type AgendaGridProps = {
  view: AgendaView;
  days: Date[];
  appointments: AgendaAppointment[];
  /** Fired when an empty slot is clicked; `date` is the slot start (local time). */
  onSlotClick: (date: Date) => void;
  onAppointmentClick: (appointment: AgendaAppointment) => void;
  /** Slots whose complement is shaded (empty = no shading). */
  shadingSlots?: WorkingHoursSlot[];
};

export function AgendaGrid({
  view,
  days,
  appointments,
  onSlotClick,
  onAppointmentClick,
  shadingSlots = [],
}: AgendaGridProps) {
  const now = useNowMinute();
  const gridHeight = SLOT_COUNT * ROW_HEIGHT;
  const isWeek = view === "week";

  const byDay = new Map<string, AgendaAppointment[]>();
  for (const a of appointments) {
    const key = dayKey(new Date(a.start_time));
    const list = byDay.get(key);
    if (list) list.push(a);
    else byDay.set(key, [a]);
  }

  const gridTemplateColumns = `${TIME_COLUMN_WIDTH}px repeat(${days.length}, minmax(${isWeek ? WEEK_COLUMN_MIN_WIDTH : 0}px, 1fr))`;
  const minWidth = isWeek
    ? TIME_COLUMN_WIDTH + days.length * WEEK_COLUMN_MIN_WIDTH
    : undefined;

  return (
    <div
      className="max-w-full overflow-x-auto rounded-lg border bg-card"
      data-testid="agenda-grid"
    >
      <div style={{ minWidth }}>
        <div
          className="sticky top-0 z-20 grid border-b bg-card"
          style={{ gridTemplateColumns }}
        >
          <div />
          {days.map((day) => (
            <div
              key={dayKey(day)}
              className={cn(
                "border-l px-2 py-2 text-center text-sm",
                isToday(day) && "bg-primary-soft font-semibold text-primary",
              )}
            >
              <span className="capitalize">
                {format(day, isWeek ? "EEE" : "EEEE", { locale: es })}
              </span>{" "}
              <span>{format(day, "d")}</span>
            </div>
          ))}
        </div>

        <div className="grid" style={{ gridTemplateColumns }}>
          <div className="relative" style={{ height: gridHeight }}>
            {hourLabels.map(({ hour }) => (
              <span
                key={hour}
                className={cn(
                  "absolute right-2 text-xs text-muted-foreground",
                  // The first label sits below the top edge so it is not clipped.
                  hour === AGENDA_START_HOUR
                    ? "translate-y-0.5"
                    : "-translate-y-1/2",
                )}
                style={{
                  top:
                    ((hour - AGENDA_START_HOUR) * 60 * ROW_HEIGHT) /
                    SLOT_MINUTES,
                }}
              >
                {String(hour).padStart(2, "0")}:00
              </span>
            ))}
          </div>

          {days.map((day) => {
            const positioned = layoutDayAppointments(
              day,
              byDay.get(dayKey(day)) ?? [],
            );
            const outside = getOutsideRanges(
              day.getDay(),
              shadingSlots,
              AGENDA_START_HOUR * 60,
              AGENDA_END_HOUR * 60,
            );
            const today = isToday(day);
            const nowMinutes = today
              ? differenceInMinutes(
                  now,
                  new Date(
                    day.getFullYear(),
                    day.getMonth(),
                    day.getDate(),
                    AGENDA_START_HOUR,
                  ),
                )
              : -1;
            const showNow =
              nowMinutes >= 0 &&
              nowMinutes <= (AGENDA_END_HOUR - AGENDA_START_HOUR) * 60;

            return (
              <div
                key={dayKey(day)}
                className={cn(
                  "relative border-l",
                  today && "bg-primary-soft/30",
                )}
                style={{ height: gridHeight }}
                data-day={dayKey(day)}
              >
                {slotTimes.map(({ hour, minute }, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Nuevo turno ${format(day, "d 'de' MMMM", { locale: es })} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`}
                    onClick={() =>
                      onSlotClick(
                        new Date(
                          day.getFullYear(),
                          day.getMonth(),
                          day.getDate(),
                          hour,
                          minute,
                        ),
                      )
                    }
                    className={cn(
                      "block w-full cursor-pointer transition-colors hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:outline-none",
                      minute === 0 ? "border-t" : "border-t border-dashed",
                      i === 0 && "border-t-0",
                    )}
                    style={{ height: ROW_HEIGHT }}
                  />
                ))}

                {outside.map((r) => (
                  <div
                    key={r.from}
                    aria-hidden
                    data-testid="outside-hours"
                    className="pointer-events-none absolute right-0 left-0 bg-muted/60"
                    style={{
                      top:
                        ((r.from - AGENDA_START_HOUR * 60) / SLOT_MINUTES) *
                        ROW_HEIGHT,
                      height: ((r.to - r.from) / SLOT_MINUTES) * ROW_HEIGHT,
                    }}
                  />
                ))}

                {positioned.map((p) => (
                  <AppointmentBlock
                    key={p.appointment.id}
                    positioned={p}
                    onClick={onAppointmentClick}
                  />
                ))}

                {showNow ? (
                  <div
                    aria-hidden
                    data-testid="now-line"
                    className="pointer-events-none absolute right-0 left-0 z-10 flex items-center"
                    style={{ top: (nowMinutes / SLOT_MINUTES) * ROW_HEIGHT }}
                  >
                    <span className="-ml-1 size-2 rounded-full bg-error" />
                    <span className="h-px flex-1 bg-error" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
