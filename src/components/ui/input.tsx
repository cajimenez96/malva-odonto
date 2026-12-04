import * as React from "react";
import { cn } from "cn";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-4 py-3 text-base text-foreground transition-[color,box-shadow,border-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground hover:border-border-strong focus-visible:border-primary focus-visible:shadow-focus disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-[#F3F4F6] disabled:bg-[#F9FAFB] disabled:text-[#9CA3AF] aria-invalid:border-destructive aria-invalid:shadow-focus-error md:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
