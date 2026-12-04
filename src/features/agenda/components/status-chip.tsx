import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { AppointmentStatus } from "../schemas";

const STATUS_CHIP: Record<
  AppointmentStatus,
  { label: string; variant: React.ComponentProps<typeof Badge>["variant"] }
> = {
  pendiente: { label: "Pendiente", variant: "info" },
  confirmado: { label: "Confirmado", variant: "success" },
  atendido: { label: "Atendido", variant: "secondary" },
  ausente: { label: "Ausente", variant: "warning" },
  cancelado: { label: "Cancelado", variant: "error" },
};

const STATUS_DOT: Record<AppointmentStatus, string> = {
  pendiente: "bg-info",
  confirmado: "bg-success",
  atendido: "bg-secondary-foreground",
  ausente: "bg-warning",
  cancelado: "bg-error",
};

/** Compact status indicator for blocks too small to fit the full chip. */
export function StatusDot({
  status,
  className,
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      title={STATUS_CHIP[status].label}
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        STATUS_DOT[status],
        className,
      )}
    />
  );
}

export function statusLabel(status: AppointmentStatus) {
  return STATUS_CHIP[status].label;
}

export function StatusChip({
  status,
  className,
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  const { label, variant } = STATUS_CHIP[status];
  return (
    <Badge
      variant={variant}
      className={cn("h-4 px-1.5 py-0 text-[10px] leading-none", className)}
    >
      {label}
    </Badge>
  );
}
