import { cn } from "@/lib/utils";

import { formatARS } from "../format";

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
