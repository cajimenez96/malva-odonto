"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { usePatient } from "../queries";
import type { PatientDetail } from "../schemas";
import { PatientForm } from "./patient-form";
import { PatientHeader } from "./patient-header";

const TABS = [
  { value: "historia", label: "Historia Clínica" },
  { value: "odontograma", label: "Odontograma" },
  { value: "evoluciones", label: "Evoluciones y RX" },
  { value: "cuenta", label: "Cuenta Corriente" },
] as const;

type TabValue = (typeof TABS)[number]["value"];

function parseTab(raw: string | null): TabValue {
  return TABS.find((t) => t.value === raw)?.value ?? "historia";
}

function ComingSoon() {
  return (
    <p className="py-8 text-center text-muted-foreground">
      Disponible próximamente
    </p>
  );
}

export function PatientDetailView({ initial }: { initial: PatientDetail }) {
  const { data: patient } = usePatient(initial.id, initial);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = parseTab(searchParams.get("tab"));

  function onTabChange(next: string) {
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-4">
      <PatientHeader patient={patient} />
      <Tabs value={tab} onValueChange={onTabChange}>
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="px-4">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="historia" className="flex flex-col gap-6 pt-2">
          <Card>
            <CardHeader>
              <CardTitle>Datos filiatorios</CardTitle>
            </CardHeader>
            <CardContent>
              <PatientForm key={patient.id} patient={patient} />
            </CardContent>
          </Card>
          {/* MAL-08: anamnesis questionnaire goes here. */}
          <section
            id="anamnesis-slot"
            aria-label="Cuestionario de anamnesis"
            className="rounded-lg border border-dashed p-4 text-center text-muted-foreground"
          >
            El cuestionario de anamnesis estará disponible próximamente
          </section>
        </TabsContent>
        {TABS.slice(1).map((t) => (
          <TabsContent key={t.value} value={t.value}>
            <ComingSoon />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
