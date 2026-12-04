import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

export function formatEvolutionLabel(evolution: {
  evolution_date: string;
  treatment: string;
}): string {
  const date = format(parseISO(evolution.evolution_date), "dd/MM/yyyy", {
    locale: es,
  });
  const treatment = evolution.treatment;
  return `${date} · ${treatment.length > 40 ? `${treatment.slice(0, 40)}…` : treatment}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
