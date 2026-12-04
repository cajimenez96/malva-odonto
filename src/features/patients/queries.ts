"use client";

import { callAction } from "@/lib/action-result";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createPatient,
  getPatient,
  listPatients,
  updateAnamnesis,
  updatePatient,
} from "./actions";
import type { AnamnesisFormValues } from "./anamnesis";
import type {
  PatientDetail,
  PatientFormValues,
  QuickPatientFormValues,
} from "./schemas";

export const patientKeys = {
  all: ["patients"] as const,
  lists: () => [...patientKeys.all, "list"] as const,
  list: (search: string) => [...patientKeys.lists(), search] as const,
  detail: (id: string) => [...patientKeys.all, "detail", id] as const,
};

export function usePatients(search: string) {
  return useQuery({
    queryKey: patientKeys.list(search),
    queryFn: async () => {
      const result = await listPatients(search);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    placeholderData: (previous) => previous,
  });
}

/** Resolves with the full ActionResult so forms can map fieldErrors themselves. */
export function useCreatePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: QuickPatientFormValues) =>
      callAction(() => createPatient(values)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({ queryKey: patientKeys.lists() });
      }
    },
  });
}

export function usePatient(id: string, initialData: PatientDetail) {
  return useQuery({
    queryKey: patientKeys.detail(id),
    queryFn: async () => {
      const result = await getPatient(id);
      if (!result.ok) throw new Error(result.error);
      if (!result.data) throw new Error("Paciente no encontrado");
      return result.data;
    },
    initialData,
  });
}

/** Resolves with the full ActionResult so the form can map fieldErrors. */
export function useUpdatePatient(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: PatientFormValues) =>
      callAction(() => updatePatient(id, values)),
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.setQueryData(patientKeys.detail(id), result.data);
        return queryClient.invalidateQueries({ queryKey: patientKeys.lists() });
      }
    },
  });
}

/** Updates the detail cache with the returned row so header alerts refresh at once. */
export function useUpdateAnamnesis(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: AnamnesisFormValues) =>
      callAction(() => updateAnamnesis(id, values)),
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.setQueryData(patientKeys.detail(id), result.data);
      }
    },
  });
}
