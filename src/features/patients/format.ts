const arsFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export function formatARS(amount: number): string {
  return arsFormatter.format(amount);
}

export function formatFullName(p: { last_name: string; first_name: string }) {
  return `${p.last_name}, ${p.first_name}`;
}
