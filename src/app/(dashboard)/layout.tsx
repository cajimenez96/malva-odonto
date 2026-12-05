import Image from "next/image";
import { Suspense, type ReactNode } from "react";

import isotipo from "@/assets/isotipo.png";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileNav } from "@/features/auth/mobile-nav";
import { NavLinks } from "@/features/auth/nav-links";
import { UserMenu } from "@/features/auth/user-menu";

function UserMenuFallback() {
  return <Skeleton className="h-20 w-full" />;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r bg-card p-4 md:flex">
        <div className="flex items-center gap-2 px-3">
          <Image
            src={isotipo}
            alt=""
            priority
            sizes="32px"
            className="size-8 shrink-0"
          />
          <span className="text-lg font-semibold">Malva Odontología</span>
        </div>
        {/* NavLinks reads usePathname(), which needs a Suspense boundary under cacheComponents. */}
        <Suspense fallback={<Skeleton className="h-24 w-full" />}>
          <NavLinks />
        </Suspense>
        <div className="mt-auto">
          <Suspense fallback={<UserMenuFallback />}>
            <UserMenu />
          </Suspense>
        </div>
      </aside>
      <header className="flex items-center gap-2 border-b bg-card px-2 py-2 md:hidden">
        <Suspense fallback={<Skeleton className="size-11" />}>
          <MobileNav>
            <Suspense fallback={<UserMenuFallback />}>
              <UserMenu />
            </Suspense>
          </MobileNav>
        </Suspense>
        <Image
          src={isotipo}
          alt=""
          priority
          sizes="28px"
          className="size-7 shrink-0"
        />
        <span className="font-semibold">Malva Odontología</span>
      </header>
      <div className="flex-1 p-4 md:p-6">{children}</div>
    </div>
  );
}
