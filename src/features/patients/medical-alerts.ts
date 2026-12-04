import type { AnamnesisData } from "./anamnesis";

/** Pure: critical anamnesis answers → alert labels, fixed order, no duplicates. */
export function deriveMedicalAlerts(anamnesis: AnamnesisData): string[] {
  const c = anamnesis.conditions ?? {};
  const alerts: string[] = [];
  if (c.alergias === true) alerts.push("Alergias");
  if (c.diabetes === true) alerts.push("Diabetes");
  if (c.presionArterialAlta === true) alerts.push("Hipertensión");
  if (anamnesis.isPregnant === true) alerts.push("Embarazo");
  if (anamnesis.takesAspirinFrequently === true)
    alerts.push("Aspirinas/anticoagulantes");
  if (c.hemofilia === true) alerts.push("Hemofilia");
  if (c.afeccionesCardiacas === true) alerts.push("Afecciones cardíacas");
  return alerts;
}
