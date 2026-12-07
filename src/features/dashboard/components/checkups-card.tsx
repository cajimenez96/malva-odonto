"use client";

import Link from "next/link";
import { formatDistanceToNowStrict, format, subMonths } from "date-fns";
import { es } from "date-fns/locale";

import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { WhatsappReminderButton } from "@/components/whatsapp-reminder-button";
import { doctorTitle } from "@/features/agenda/working-hours";
import { checkupReminderMessage } from "@/lib/whatsapp";

import { useCheckupsDue } from "../queries";

const CHECKUP_MONTHS = 6;

/**
 * "Controles pendientes": patients not seen for 6+ months with no future appointment.
 * `showDoctor` adds the doctor of the last visit (secretaria sees every doctor's patients).
 */
export function CheckupsCard({
  now,
  showDoctor,
}: {
  now: Date | null;
  showDoctor: boolean;
}) {
  const input = now
    ? { cutoff: subMonths(now, CHECKUP_MONTHS).toISOString() }
    : null;
  const { data, isPending, error } = useCheckupsDue(input);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Controles pendientes</CardTitle>
        <CardDescription>
          Pacientes que hace 6 meses o más no vienen y no tienen turno
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error.message}
          </p>
        ) : isPending || !now ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : data.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay pacientes para recordar control
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <ul className="flex flex-col divide-y rounded-lg border">
              {data.rows.map((r) => {
                const visit = new Date(r.last_visit_at);
                return (
                  <li
                    key={r.patient_id}
                    className="flex flex-col gap-2 px-3 py-2"
                  >
                    <Link
                      href={`/pacientes/${r.patient_id}`}
                      className="truncate font-medium hover:underline"
                    >
                      {r.last_name}, {r.first_name}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      Última visita:{" "}
                      {format(visit, "d MMM yyyy", { locale: es })} (
                      {formatDistanceToNowStrict(visit, {
                        locale: es,
                        addSuffix: true,
                      })}
                      )
                      {showDoctor && r.doctor_name
                        ? ` · ${doctorTitle(r.doctor_name)}`
                        : ""}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm">{r.phone}</span>
                      <WhatsappReminderButton
                        phone={r.phone}
                        message={checkupReminderMessage({
                          patientFirstName: r.first_name,
                          doctorName: doctorTitle(r.doctor_name),
                        })}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            {data.total > data.rows.length ? (
              <p className="text-sm text-muted-foreground">
                y {data.total - data.rows.length} más
              </p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
