import { Suspense } from "react";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentProfile } from "@/features/auth/queries";
import { UsersView } from "@/features/users/components/users-view";

/** The proxy already redirects other roles; this re-checks on the server as defense in depth. */
async function UsersGate() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "administrador") redirect("/agenda");
  return <UsersView />;
}

export default function UsuariosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4" aria-busy="true">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      }
    >
      <UsersGate />
    </Suspense>
  );
}
