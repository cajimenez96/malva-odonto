import { cn } from "@/lib/utils";

import { formatARS } from "../format";
import type { DoctorBalance } from "../schemas";

export function BalanceBadge({ balance }: { balance: number }) {
  const owes = balance > 0;
  const inFavor = balance < 0;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap",
        owes && "bg-error-soft text-error",
        inFavor && "bg-info-soft text-info",
        !owes && !inFavor && "bg-success-soft text-success",
      )}
    >
      {owes
        ? `Debe ${formatARS(balance)}`
        : inFavor
          ? `A favor ${formatARS(-balance)}`
          : "Al día"}
    </span>
  );
}

/**
 * One compact badge per doctor with a non-zero balance ("<doctor> · Debe $ X"),
 * "Al día" when every account is settled. Wraps so it stays usable at 375px.
 */
export function DoctorBalanceBadges({
  balances,
  className,
}: {
  balances: DoctorBalance[];
  className?: string;
}) {
  if (balances.length === 0) return <BalanceBadge balance={0} />;
  return (
    <span className={cn("flex flex-wrap gap-1.5", className)}>
      {balances.map(({ doctor, balance }) => (
        <span
          key={doctor.id}
          data-testid="doctor-balance"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-medium",
            balance > 0 ? "bg-error-soft text-error" : "bg-info-soft text-info",
          )}
        >
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: doctor.calendar_color }}
          />
          {doctor.full_name} ·{" "}
          {balance > 0
            ? `Debe ${formatARS(balance)}`
            : `A favor ${formatARS(-balance)}`}
        </span>
      ))}
    </span>
  );
}
