import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getCurrentProfile } from "@/features/auth/queries";
import { DashboardSkeleton } from "@/features/dashboard/components/dashboard-skeleton";
import { DoctorDashboard } from "@/features/dashboard/components/doctor-dashboard";
import { SecretaryDashboard } from "@/features/dashboard/secretary/components/secretary-dashboard";

/** Reads the session (cookies), so it must render inside <Suspense>. */
async function InicioContent() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "secretaria") {
    return <SecretaryDashboard firstName={profile.first_name} />;
  }
  if (profile.role !== "odontologa") redirect("/usuarios");
  return <DoctorDashboard firstName={profile.first_name} />;
}

export default function InicioPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <InicioContent />
    </Suspense>
  );
}
