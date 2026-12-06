import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import type { CashInput, MonthInput } from "../../schemas";

/** Percentage of absences over closed appointments; null when there are none. */
export function absencePercent(attended: number, absent: number) {
  const closed = attended + absent;
  return closed === 0 ? null : (absent / closed) * 100;
}

/** Booked minutes over working minutes, as a percentage; null without working hours. */
export function occupancyPercent(
  bookedMinutes: number,
  workingMinutes: number | null,
) {
  if (!workingMinutes) return null;
  return (bookedMinutes / workingMinutes) * 100;
}

/** Minutes between two "HH:mm[:ss]" times. */
export function minutesBetween(start: string, end: string) {
  const toMin = (t: string) => {
    const [h, m] = t.split(":");
    return Number(h) * 60 + Number(m);
  };
  return toMin(end) - toMin(start);
}

/** Working minutes in a month: hours per weekday times how often that weekday occurs. */
export function workingMinutesForMonth(
  hours: { weekday: number; start_time: string; end_time: string }[],
  weekdayCounts: number[],
) {
  return hours.reduce(
    (sum, h) =>
      sum +
      minutesBetween(h.start_time, h.end_time) *
        (weekdayCounts[h.weekday] ?? 0),
    0,
  );
}

const DAY = "yyyy-MM-dd";

/** Browser-local day/week (Monday start)/month boundaries as plain dates. */
export function cashRanges(now: Date): CashInput {
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  return {
    today: format(now, DAY),
    weekStart: format(weekStart, DAY),
    weekEnd: format(addDays(weekStart, 6), DAY),
    monthStart: format(startOfMonth(now), DAY),
    monthEnd: format(endOfMonth(now), DAY),
  };
}

/** Browser-local month as ISO instants plus the occurrence count of each weekday. */
export function monthRange(now: Date): MonthInput {
  const first = startOfMonth(now);
  const next = startOfMonth(addMonths(now, 1));
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (let d = first; d < next; d = addDays(d, 1)) {
    weekdayCounts[d.getDay()] += 1;
  }
  return {
    from: first.toISOString(),
    to: next.toISOString(),
    weekdayCounts,
  };
}
