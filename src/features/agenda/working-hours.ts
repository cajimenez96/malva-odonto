import type { WorkingHoursSlot } from "./schemas";

/** "HH:MM" (or "HH:MM:SS") -> minutes since midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":");
  return Number(h) * 60 + Number(m);
}

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * True when [start, end] lies fully inside ONE of the slots of that weekday.
 * Uses the browser's local time, like the rest of the agenda (weekday 0 = Sunday).
 * A range that crosses midnight is never inside a slot.
 */
export function isWithinWorkingHours(
  start: Date,
  end: Date,
  slots: WorkingHoursSlot[],
): boolean {
  if (!sameLocalDay(start, end)) return false;
  const startMin = start.getHours() * 60 + start.getMinutes();
  const endMin = end.getHours() * 60 + end.getMinutes();
  return slots.some(
    (s) =>
      s.weekday === start.getDay() &&
      startMin >= timeToMinutes(s.start_time) &&
      endMin <= timeToMinutes(s.end_time),
  );
}

/**
 * Whether saving this range should raise the "outside working hours" warning.
 * A doctor with no hours loaded never triggers it.
 */
export function isOutsideWorkingHours(
  start: Date,
  end: Date,
  slots: WorkingHoursSlot[],
): boolean {
  return slots.length > 0 && !isWithinWorkingHours(start, end, slots);
}

export type MinuteRange = { from: number; to: number };

/**
 * Minute ranges of [windowStart, windowEnd] NOT covered by the slots of `weekday`.
 * Returns [] when there are no slots at all (nothing to shade); a weekday without
 * slots (while other days have some) is shaded entirely.
 */
export function getOutsideRanges(
  weekday: number,
  slots: WorkingHoursSlot[],
  windowStart: number,
  windowEnd: number,
): MinuteRange[] {
  if (slots.length === 0) return [];
  const covered = slots
    .filter((s) => s.weekday === weekday)
    .map((s) => ({
      from: Math.max(timeToMinutes(s.start_time), windowStart),
      to: Math.min(timeToMinutes(s.end_time), windowEnd),
    }))
    .filter((r) => r.to > r.from)
    .sort((a, b) => a.from - b.from);

  const result: MinuteRange[] = [];
  let cursor = windowStart;
  for (const r of covered) {
    if (r.from > cursor) result.push({ from: cursor, to: r.from });
    cursor = Math.max(cursor, r.to);
  }
  if (cursor < windowEnd) result.push({ from: cursor, to: windowEnd });
  return result;
}

/** "Dra. X" without doubling the prefix when the stored name already has it. */
export function doctorTitle(fullName: string): string {
  const bare = fullName.trim().replace(/^dra?\.?\s+/i, "");
  return `Dra. ${bare}`;
}
