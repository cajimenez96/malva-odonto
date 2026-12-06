import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import isotipo from "@/assets/isotipo.png";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { getCurrentProfile } from "@/features/auth/queries";
import { RoleMobileNav, RoleNavLinks } from "@/features/auth/role-nav";
import { UserMenu } from "@/features/auth/user-menu";

/** Mobile header avatar (links to the profile). Reads cookies: render inside <Suspense>. */
async function HeaderAvatar() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  return (
    <Link href="/perfil" title="Mi perfil" className="ml-auto">
      <UserAvatar
        name={profile.full_name}
        src={profile.avatar_url}
        className="size-8"
      />
      <span className="sr-only">Mi perfil: {profile.full_name}</span>
    </Link>
  );
}

function UserMenuFallback() {
  return <Skeleton className="h-20 w-full" />;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    // Fixed viewport shell: the sidebar (and its sign-out button) or the mobile
    // header always stay in view; only the page content scrolls.
    <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
      <aside className="hidden w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r bg-card p-4 md:flex">
        <div className="flex items-center gap-2 px-3">
          <Image
            src={isotipo}
            alt=""
            priority
            sizes="32px"
            className="size-8 shrink-0"
          />
          <span className="text-lg font-semibold">Malva</span>
        </div>
        {/* NavLinks reads usePathname() and the role reads cookies, which need a Suspense boundary under cacheComponents. */}
        <Suspense fallback={<Skeleton className="h-24 w-full" />}>
          <RoleNavLinks />
        </Suspense>
        <div className="mt-auto">
          <Suspense fallback={<UserMenuFallback />}>
            <UserMenu />
          </Suspense>
        </div>
      </aside>
      <header className="flex shrink-0 items-center gap-2 border-b bg-card px-2 py-2 md:hidden">
        <Suspense fallback={<Skeleton className="size-11" />}>
          <RoleMobileNav>
            <Suspense fallback={<UserMenuFallback />}>
              <UserMenu />
            </Suspense>
          </RoleMobileNav>
        </Suspense>
        <Image
          src={isotipo}
          alt=""
          priority
          sizes="28px"
          className="size-7 shrink-0"
        />
        <span className="font-semibold">Malva Odontología</span>
        <Suspense fallback={null}>
          <HeaderAvatar />
        </Suspense>
      </header>
      <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:p-6">
        {children}
      </main>
    </div>
  );
}
