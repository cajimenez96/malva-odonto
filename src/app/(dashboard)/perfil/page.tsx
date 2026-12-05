import { Suspense } from "react";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentProfile } from "@/features/auth/queries";
import { ProfileView } from "@/features/profile/components/profile-view";

async function ProfileGate() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Mi perfil</h1>
      <ProfileView />
    </div>
  );
}

export default function PerfilPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4" aria-busy="true">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <ProfileGate />
    </Suspense>
  );
}
