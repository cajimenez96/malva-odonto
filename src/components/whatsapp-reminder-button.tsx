import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { whatsappUrl } from "@/lib/whatsapp";

/** Opens WhatsApp with a prefilled message; disabled (never hidden) when the phone is invalid. */
export function WhatsappReminderButton({
  phone,
  message,
  size = "xs",
  className,
}: {
  phone: string;
  message: string;
  size?: "xs" | "sm" | "default";
  className?: string;
}) {
  const href = whatsappUrl(phone, message);

  if (!href) {
    return (
      <Button
        type="button"
        size={size}
        variant="outline"
        disabled
        title="Falta un teléfono válido del paciente"
        className={className}
      >
        <MessageCircle />
        Recordar por WhatsApp
      </Button>
    );
  }

  return (
    <Button asChild size={size} variant="outline" className={className}>
      <a href={href} target="_blank" rel="noopener noreferrer">
        <MessageCircle />
        Recordar por WhatsApp
      </a>
    </Button>
  );
}
