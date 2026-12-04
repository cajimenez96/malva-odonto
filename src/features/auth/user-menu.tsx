import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";

import { signOut } from "./actions";
import { getCurrentProfile } from "./queries";

/** Doctor indicator (name + calendar color) and sign-out button. Reads cookies: render inside <Suspense>. */
export async function UserMenu() {
  const profile = await getCurrentProfile();

  return (
    <div className="flex flex-col gap-3">
      {profile && (
        <div className="flex items-center gap-2 text-sm font-medium">
          <span
            aria-hidden
            className="size-3 shrink-0 rounded-full"
            style={{ backgroundColor: profile.calendar_color }}
          />
          <span data-testid="doctor-name">{profile.full_name}</span>
        </div>
      )}
      <form action={signOut}>
        <Button type="submit" variant="outline" size="sm" className="w-full">
          <LogOut />
          Cerrar sesión
        </Button>
      </form>
    </div>
  );
}
