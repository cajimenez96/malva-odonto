"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, UserCog, Users } from "lucide-react";

import { cn } from "@/lib/utils";

const HOME_LINK = { href: "/inicio", label: "Inicio", icon: House };

const CLINICAL_LINKS = [
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/pacientes", label: "Pacientes", icon: Users },
];

// The administrador only manages users: it sees no clinical section.
const ADMIN_LINKS = [{ href: "/usuarios", label: "Usuarios", icon: UserCog }];

export function NavLinks({
  isAdmin = false,
  showHome = false,
  onNavigate,
}: {
  isAdmin?: boolean;
  /** "Inicio" panel link: odontologa and secretaria. */
  showHome?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const links = isAdmin
    ? ADMIN_LINKS
    : showHome
      ? [HOME_LINK, ...CLINICAL_LINKS]
      : CLINICAL_LINKS;

  return (
    <nav className="flex flex-col gap-1">
      {links.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-muted",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
