import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function PatientNotFound() {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <h1 className="text-xl font-semibold">Paciente no encontrado</h1>
      <p className="text-muted-foreground">
        El paciente que buscás no existe o fue eliminado.
      </p>
      <Button asChild>
        <Link href="/pacientes">Volver a pacientes</Link>
      </Button>
    </div>
  );
}
