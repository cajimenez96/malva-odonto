import { Suspense } from "react";
import { notFound } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { fetchPatientDetail } from "@/features/patients/actions";
import { PatientDetailView } from "@/features/patients/components/patient-detail-view";

/**
 * Layout client hooks (usePathname in NavLinks) need a known pathname to
 * prerender the shell; a sample id lets the build succeed while real ids
 * still render on demand.
 */
async function PatientContent({ params }: PageProps<"/pacientes/[id]">) {
  const { id } = await params;
  const result = await fetchPatientDetail(id);
  if (!result.ok) throw new Error(result.error);
  if (!result.data) notFound();
  return <PatientDetailView initial={result.data} />;
}

function PatientSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-8 w-60" />
      <Skeleton className="h-5 w-80 max-w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function PatientPage(props: PageProps<"/pacientes/[id]">) {
  return (
    <Suspense fallback={<PatientSkeleton />}>
      <PatientContent {...props} />
    </Suspense>
  );
}
