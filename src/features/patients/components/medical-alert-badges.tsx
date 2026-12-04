import { TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";

const CRITICAL = /alerg|hemofil|aspirin|anticoag|embaraz|card[ií]ac|coraz/i;

/** Red for conditions that change treatment immediately; amber for the rest. */
export function MedicalAlertBadges({ alerts }: { alerts: string[] }) {
  if (alerts.length === 0) return null;
  return (
    <div
      role="alert"
      aria-label="Alertas médicas"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-error/30 bg-error-soft/40 px-3 py-2"
    >
      <span className="flex items-center gap-1 text-sm font-semibold text-error">
        <TriangleAlert className="size-4" aria-hidden />
        Alertas médicas
      </span>
      {alerts.map((alert) => (
        <Badge key={alert} variant={CRITICAL.test(alert) ? "error" : "warning"}>
          {alert}
        </Badge>
      ))}
    </div>
  );
}
