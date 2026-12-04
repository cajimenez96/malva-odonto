"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createPatient, listPatients } from "./actions";
import type { QuickPatientFormValues } from "./schemas";

export const patientKeys = {
  all: ["patients"] as const,
  lists: () => [...patientKeys.all, "list"] as const,
  list: (search: string) => [...patientKeys.lists(), search] as const,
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
    mutationFn: (values: QuickPatientFormValues) => createPatient(values),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({ queryKey: patientKeys.lists() });
      }
    },
  });
}
