"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { QuickPatientForm } from "./quick-patient-form";

export function NewPatientDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus data-icon="inline-start" />
          Nuevo paciente
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo paciente</DialogTitle>
          <DialogDescription>
            Solo apellido, nombre y teléfono son obligatorios.
          </DialogDescription>
        </DialogHeader>
        <QuickPatientForm
          onCancel={() => setOpen(false)}
          onCreated={() => {
            toast.success("Paciente creado");
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
