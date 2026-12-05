import { differenceInYears, parseISO } from "date-fns";
import { Phone, ShieldPlus } from "lucide-react";

import { formatFullName } from "../format";
import type { PatientDetail } from "../schemas";
import { DoctorBalanceBadges } from "./balance-badge";
import { MedicalAlertBadges } from "./medical-alert-badges";

export function PatientHeader({ patient }: { patient: PatientDetail }) {
  const age = patient.birth_date
    ? differenceInYears(new Date(), parseISO(patient.birth_date))
    : null;

  return (
    <header className="sticky top-0 z-10 -mx-4 -mt-4 flex flex-col gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:-mt-6 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-xl font-semibold">{formatFullName(patient)}</h1>
        <DoctorBalanceBadges balances={patient.balances} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {age !== null && <span>{age} años</span>}
        <span className="flex items-center gap-1">
          <Phone className="size-3.5" aria-hidden />
          {patient.phone}
        </span>
        {patient.health_insurance && (
          <span className="flex items-center gap-1">
            <ShieldPlus className="size-3.5" aria-hidden />
            {patient.health_insurance}
          </span>
        )}
      </div>
      <MedicalAlertBadges alerts={patient.medical_alerts} />
    </header>
  );
}
