"use client";

import { useEffect, useState } from "react";
import { Search, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { formatFullName } from "@/features/patients/format";
import { usePatients } from "@/features/patients/queries";

import type { PickedPatient } from "../schemas";

const DEBOUNCE_MS = 300;

function patientHint(p: PickedPatient) {
  return p.dni ? `DNI ${p.dni}` : p.phone;
}

type Props = {
  value: PickedPatient | null;
  onChange: (patient: PickedPatient | null) => void;
  onCreateRequested: () => void;
  invalid?: boolean;
};

/** Searchable patient picker (debounced, reuses the patients list query). */
export function PatientPicker({
  value,
  onChange,
  onCreateRequested,
  invalid,
}: Props) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setSearch(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [input]);

  const { data, isError, isFetching } = usePatients(search);
  const busy = isFetching || input.trim() !== search;

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border bg-primary-soft px-4 py-2">
        <div className="min-w-0">
          <p className="truncate font-medium" data-testid="picked-patient">
            {formatFullName(value)}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {patientHint(value)}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange(null)}
        >
          Cambiar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id="patient-search"
          type="search"
          autoComplete="off"
          placeholder="Buscar por apellido, nombre o DNI"
          aria-label="Buscar paciente"
          aria-invalid={invalid}
          className="pl-9"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
      </div>
      <ul
        aria-label="Resultados de pacientes"
        aria-busy={busy}
        className={cn(
          "max-h-48 divide-y overflow-y-auto rounded-lg border",
          busy && "opacity-60",
        )}
      >
        {isError ? (
          <li className="px-4 py-3 text-sm text-destructive">
            No se pudieron cargar los pacientes.
          </li>
        ) : data && data.length === 0 && !busy ? (
          <li className="px-4 py-3 text-sm text-muted-foreground">
            Sin resultados.
          </li>
        ) : (
          (data ?? []).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onChange(p)}
                className="flex min-h-11 w-full flex-col items-start justify-center px-4 py-2 text-left hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:outline-none"
              >
                <span className="text-sm font-medium">{formatFullName(p)}</span>
                <span className="text-xs text-muted-foreground">
                  {patientHint(p)}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={onCreateRequested}
      >
        <UserPlus data-icon="inline-start" />+ Crear paciente rápido
      </Button>
    </div>
  );
}
