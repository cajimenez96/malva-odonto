"use client";

import { useQueryClient } from "@tanstack/react-query";

import { fileKeys } from "./queries";

export function useInvalidatePatientFiles(patientId: string) {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: fileKeys.list(patientId) });
}
