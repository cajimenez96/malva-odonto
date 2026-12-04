import { differenceInMinutes } from "date-fns";

import {
  AGENDA_END_HOUR,
  AGENDA_START_HOUR,
  ROW_HEIGHT,
  SLOT_MINUTES,
} from "./config";
import type { AgendaAppointment } from "./schemas";

export type PositionedAppointment = {
  appointment: AgendaAppointment;
  top: number;
  height: number;
  /** Zero-based lane within its overlap cluster. */
  lane: number;
  lanes: number;
};

/**
 * Positions appointments of ONE day: vertical placement from start/duration,
 * and side-by-side lanes for overlapping ones (greedy column assignment per cluster).
 */
export function layoutDayAppointments(
  day: Date,
  appointments: AgendaAppointment[],
): PositionedAppointment[] {
  const dayStart = new Date(day);
  dayStart.setHours(AGENDA_START_HOUR, 0, 0, 0);
  const visibleMinutes = (AGENDA_END_HOUR - AGENDA_START_HOUR) * 60;
  const pxPerMinute = ROW_HEIGHT / SLOT_MINUTES;

  const items = appointments
    .map((appointment) => {
      const startMin = differenceInMinutes(
        new Date(appointment.start_time),
        dayStart,
      );
      const endMin = startMin + appointment.duration_minutes;
      return {
        appointment,
        startMin: Math.max(startMin, 0),
        endMin: Math.min(endMin, visibleMinutes),
      };
    })
    .filter((i) => i.endMin > i.startMin)
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const result: PositionedAppointment[] = [];
  let cluster: { item: (typeof items)[number]; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    for (const c of cluster) {
      result.push({
        appointment: c.item.appointment,
        top: c.item.startMin * pxPerMinute,
        height: (c.item.endMin - c.item.startMin) * pxPerMinute,
        lane: c.lane,
        lanes: laneEnds.length,
      });
    }
    cluster = [];
    laneEnds = [];
  };

  for (const item of items) {
    if (cluster.length > 0 && item.startMin >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.endMin);
    } else {
      laneEnds[lane] = item.endMin;
    }
    cluster.push({ item, lane });
    clusterEnd = Math.max(clusterEnd, item.endMin);
  }
  flush();
  return result;
}
