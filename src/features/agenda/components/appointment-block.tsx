import { cn } from "@/lib/utils";
import { formatFullName } from "@/features/patients/format";

import { formatTimeRange } from "../date-utils";
import type { PositionedAppointment } from "../layout";
import type { AgendaAppointment } from "../schemas";
import { StatusChip, StatusDot, statusLabel } from "./status-chip";

const COMPACT_HEIGHT = 40;

export function AppointmentBlock({
  positioned,
  onClick,
}: {
  positioned: PositionedAppointment;
  onClick: (appointment: AgendaAppointment) => void;
}) {
  const { appointment, top, height, lane, lanes } = positioned;
  const color = appointment.doctor.calendar_color;
  const cancelled = appointment.status === "cancelado";
  const compact = height < COMPACT_HEIGHT;
  const name = formatFullName(appointment.patient);
  const time = formatTimeRange(
    appointment.start_time,
    appointment.duration_minutes,
  );

  return (
    <button
      type="button"
      onClick={() => onClick(appointment)}
      aria-label={`${time}, ${name}, ${statusLabel(appointment.status)}, ${appointment.doctor.full_name}`}
      title={`${time} · ${name} · ${appointment.doctor.full_name}`}
      data-appointment-id={appointment.id}
      className={cn(
        "absolute overflow-hidden rounded-md border border-l-4 px-1.5 text-left text-foreground shadow-subtle transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        compact ? "flex items-center gap-1.5 py-0" : "py-1",
        cancelled && "opacity-60",
      )}
      style={{
        top,
        height: height - 2,
        left: `calc(${(lane / lanes) * 100}% + 1px)`,
        width: `calc(${100 / lanes}% - 2px)`,
        borderColor: color,
        backgroundColor: `color-mix(in srgb, ${color} 16%, white)`,
      }}
    >
      {compact ? (
        <>
          <StatusDot status={appointment.status} />
          <span
            className={cn(
              "truncate text-xs font-semibold",
              cancelled && "line-through",
            )}
          >
            {time.slice(0, 5)} {name}
          </span>
        </>
      ) : (
        <>
          <span
            className={cn(
              "block truncate text-xs leading-4 font-semibold",
              cancelled && "line-through",
            )}
          >
            {name}
          </span>
          <span className="flex items-center gap-1 overflow-hidden">
            <span className="truncate text-[11px] leading-4 text-muted-foreground">
              {time}
            </span>
            {height >= 56 || lanes === 1 ? (
              <StatusChip status={appointment.status} className="shrink-0" />
            ) : (
              <StatusDot status={appointment.status} />
            )}
          </span>
          {height >= 72 ? (
            <span className="block truncate text-[11px] text-muted-foreground">
              {appointment.doctor.full_name}
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}
