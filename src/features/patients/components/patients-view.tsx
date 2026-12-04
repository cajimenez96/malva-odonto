"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

import { NewPatientDialog } from "./new-patient-dialog";
import { PatientList } from "./patient-list";

const DEBOUNCE_MS = 300;

export function PatientsView() {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setSearch(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [input]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Pacientes</h1>
        <NewPatientDialog />
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Buscar por apellido, nombre o DNI"
          aria-label="Buscar pacientes"
          className="pl-9"
        />
      </div>
      <PatientList search={search} />
    </section>
  );
}
