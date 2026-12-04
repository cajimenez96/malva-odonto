"use client";

import { callAction } from "@/lib/action-result";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getOdontogram, saveOdontogram } from "./actions";
import type { OdontogramData } from "./types";

export const odontogramKeys = {
  all: ["odontogram"] as const,
  detail: (patientId: string) => [...odontogramKeys.all, patientId] as const,
};

export function useOdontogram(patientId: string) {
  return useQuery({
    queryKey: odontogramKeys.detail(patientId),
    queryFn: async () => {
      const result = await getOdontogram(patientId);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    refetchOnWindowFocus: false,
  });
}

/** Resolves with the full ActionResult; caches the saved payload on success. */
export function useSaveOdontogram(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: OdontogramData) =>
      callAction(() => saveOdontogram(patientId, data)),
    onSuccess: (result) => {
      if (result.ok) {
        queryClient.setQueryData(odontogramKeys.detail(patientId), result.data);
      }
    },
  });
}
