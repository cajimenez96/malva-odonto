"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { WEEKDAYS } from "../constants";
import { useSaveMyWorkingHours } from "../queries";
import { saveWorkingHoursSchema, type WorkingSlot } from "../schemas";

const DEFAULT_SLOT = { start_time: "09:00", end_time: "13:00" };

export function WorkingHoursEditor({ initial }: { initial: WorkingSlot[] }) {
  const [slots, setSlots] = useState<WorkingSlot[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const mutation = useSaveMyWorkingHours();

  const update = (index: number, patch: Partial<WorkingSlot>) => {
    setError(null);
    setSlots((prev) =>
      prev.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    );
  };
  const remove = (index: number) => {
    setError(null);
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };
  const add = (weekday: number) => {
    setError(null);
    setSlots((prev) => [...prev, { weekday, ...DEFAULT_SLOT }]);
  };

  const save = async () => {
    const parsed = saveWorkingHoursSchema.safeParse(slots);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisá el horario");
      return;
    }
    const result = await mutation.mutateAsync(parsed.data);
    if (result.ok) {
      toast.success("Horario actualizado");
    } else {
      setError(result.error);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y rounded-lg border">
        {WEEKDAYS.map(({ value, label }) => {
          const entries = slots
            .map((slot, index) => ({ slot, index }))
            .filter((e) => e.slot.weekday === value);
          return (
            <li
              key={value}
              data-testid="weekday-row"
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start"
            >
              <span className="w-28 shrink-0 pt-2 text-sm font-medium">
                {label}
              </span>
              <div className="flex flex-1 flex-col gap-2">
                {entries.length === 0 && (
                  <span className="pt-2 text-sm text-muted-foreground">
                    Sin atención
                  </span>
                )}
                {entries.map(({ slot, index }) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      type="time"
                      aria-label={`${label}: inicio`}
                      value={slot.start_time}
                      onChange={(e) =>
                        update(index, { start_time: e.target.value })
                      }
                      className="w-32"
                    />
                    <span aria-hidden>a</span>
                    <Input
                      type="time"
                      aria-label={`${label}: fin`}
                      value={slot.end_time}
                      onChange={(e) =>
                        update(index, { end_time: e.target.value })
                      }
                      className="w-32"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Quitar franja del ${label}`}
                      onClick={() => remove(index)}
                    >
                      <X />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => add(value)}
              >
                <Plus />
                Agregar franja
              </Button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="button" onClick={save} disabled={mutation.isPending}>
          {mutation.isPending ? "Guardando..." : "Guardar horario"}
        </Button>
      </div>
    </div>
  );
}
