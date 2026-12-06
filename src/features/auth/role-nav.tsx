import type { ReactNode } from "react";

import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";
import { getCurrentProfile } from "./queries";

/** Sidebar links for the current role. Reads cookies: render inside <Suspense>. */
export async function RoleNavLinks() {
  const profile = await getCurrentProfile();
  return (
    <NavLinks
      isAdmin={profile?.role === "administrador"}
      showHome={profile?.role !== "administrador"}
    />
  );
}

/** Mobile menu for the current role. Reads cookies: render inside <Suspense>. */
export async function RoleMobileNav({ children }: { children: ReactNode }) {
  const profile = await getCurrentProfile();
  return (
    <MobileNav
      isAdmin={profile?.role === "administrador"}
      showHome={profile?.role !== "administrador"}
    >
      {children}
    </MobileNav>
  );
}
