import { cn } from "@/lib/utils";

import { formatARS } from "../format";

export function BalanceBadge({ balance }: { balance: number }) {
  const owes = balance > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap",
        owes ? "bg-error-soft text-error" : "bg-success-soft text-success",
      )}
    >
      {owes ? `Debe ${formatARS(balance)}` : "Al día"}
    </span>
  );
}
