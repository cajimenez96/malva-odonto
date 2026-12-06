import Link from "next/link";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";

import { getCurrentProfile } from "./queries";

/** Doctor indicator (name + calendar color) and sign-out button. Reads cookies: render inside <Suspense>. */
export async function UserMenu() {
  const profile = await getCurrentProfile();

  return (
    <div className="flex flex-col gap-3">
      {profile && (
        <Link
          href="/perfil"
          title="Mi perfil"
          className="flex items-center gap-2 rounded-lg p-1 text-sm font-medium transition-colors hover:bg-muted"
        >
          <UserAvatar name={profile.full_name} src={profile.avatar_url} />
          <span className="min-w-0 flex-1 truncate" data-testid="doctor-name">
            {profile.full_name}
          </span>
          <span
            aria-hidden
            className="size-3 shrink-0 rounded-full"
            style={{ backgroundColor: profile.calendar_color }}
          />
        </Link>
      )}
      {/* Native POST (not a server action): a full-page navigation avoids
          the router re-prefetching protected links after sign-out. */}
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="outline" size="sm" className="w-full">
          <LogOut />
          Cerrar sesión
        </Button>
      </form>
    </div>
  );
}
