import {
  addDays,
  addMinutes,
  endOfWeek,
  format,
  isSameMonth,
  isSameYear,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { es } from "date-fns/locale";

import { WEEK_STARTS_ON } from "./config";
import type { AgendaView, AppointmentRange } from "./schemas";

export function getVisibleDays(view: AgendaView, date: Date): Date[] {
  if (view === "day") return [startOfDay(date)];
  const start = startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** ISO range [first day 00:00 local, day after last 00:00 local). */
export function getRange(days: Date[]): AppointmentRange {
  return {
    from: days[0].toISOString(),
    to: addDays(days[days.length - 1], 1).toISOString(),
  };
}

export function dayKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function formatRangeLabel(view: AgendaView, date: Date): string {
  if (view === "day") return format(date, "EEEE d 'de' MMMM", { locale: es });
  const start = startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON });
  const end = endOfWeek(date, { weekStartsOn: WEEK_STARTS_ON });
  if (isSameMonth(start, end)) {
    return `${format(start, "d")} – ${format(end, "d MMM yyyy", { locale: es })}`;
  }
  if (isSameYear(start, end)) {
    return `${format(start, "d MMM", { locale: es })} – ${format(end, "d MMM yyyy", { locale: es })}`;
  }
  return `${format(start, "d MMM yyyy", { locale: es })} – ${format(end, "d MMM yyyy", { locale: es })}`;
}

export function formatTimeRange(startIso: string, durationMinutes: number) {
  const start = new Date(startIso);
  return `${format(start, "HH:mm")} – ${format(addMinutes(start, durationMinutes), "HH:mm")}`;
}
