import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getCurrentProfile } from "@/features/auth/queries";
import { DashboardSkeleton } from "@/features/dashboard/components/dashboard-skeleton";
import { DoctorDashboard } from "@/features/dashboard/components/doctor-dashboard";

/** Reads the session (cookies), so it must render inside <Suspense>. */
async function InicioContent() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  // The secretaria panel arrives later; until then she keeps landing on the agenda.
  if (profile.role !== "odontologa") redirect("/agenda");
  return <DoctorDashboard firstName={profile.first_name} />;
}

export default function InicioPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <InicioContent />
    </Suspense>
  );
}
