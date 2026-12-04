import * as React from "react";
import { cn } from "cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full rounded-lg border border-input bg-background px-4 py-3 text-base text-foreground transition-[color,box-shadow,border-color] outline-none placeholder:text-muted-foreground hover:border-border-strong focus-visible:border-primary focus-visible:shadow-focus disabled:cursor-not-allowed disabled:border-[#F3F4F6] disabled:bg-[#F9FAFB] disabled:text-[#9CA3AF] aria-invalid:border-destructive aria-invalid:shadow-focus-error md:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
