"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { EvolutionsTab } from "@/features/evolutions/components/evolutions-tab";
import { Odontogram } from "@/features/odontogram/components/odontogram";
import { useOdontogramUnsaved } from "@/features/odontogram/use-unsaved-warning";

import { usePatient } from "../queries";
import type { PatientDetail } from "../schemas";
import { AnamnesisForm } from "./anamnesis-form";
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
  const odontogramUnsaved = useOdontogramUnsaved(initial.id);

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
              {t.value === "odontograma" && odontogramUnsaved && (
                <span
                  className="ml-1.5 size-2 rounded-full bg-secondary-accent"
                  role="img"
                  aria-label="Cambios sin guardar"
                />
              )}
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
          <Card>
            <CardHeader>
              <CardTitle>Historia clínica (anamnesis)</CardTitle>
            </CardHeader>
            <CardContent>
              <AnamnesisForm key={patient.id} patient={patient} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="odontograma" className="pt-2">
          <Odontogram patientId={patient.id} />
        </TabsContent>
        <TabsContent value="evoluciones">
          <EvolutionsTab patientId={patient.id} />
        </TabsContent>
        {TABS.slice(3).map((t) => (
          <TabsContent key={t.value} value={t.value}>
            <ComingSoon />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
