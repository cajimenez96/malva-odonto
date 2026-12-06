"use client";

import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { NavLinks } from "./nav-links";

export function MobileNav({
  children,
  isAdmin = false,
  showHome = false,
}: {
  children: ReactNode;
  isAdmin?: boolean;
  showHome?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Abrir menú">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-64 flex-col gap-6 p-4">
        <SheetHeader className="p-0">
          <SheetTitle>Malva Odontología</SheetTitle>
          <SheetDescription className="sr-only">
            Menú de navegación
          </SheetDescription>
        </SheetHeader>
        <NavLinks
          isAdmin={isAdmin}
          showHome={showHome}
          onNavigate={() => setOpen(false)}
        />
        {/* Close the sheet when a link inside the user menu (e.g. Mi perfil) is followed. */}
        <div
          className="mt-auto"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
