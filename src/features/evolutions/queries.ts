"use client";

import { callAction } from "@/lib/action-result";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { billingKeys } from "@/features/billing/queries";
import { patientKeys } from "@/features/patients/queries";

import {
  createEvolution,
  deleteEvolution,
  listEvolutions,
  updateEvolution,
} from "./actions";
import type { CreateEvolutionPayload, UpdateEvolutionPayload } from "./schemas";

export const evolutionKeys = {
  all: ["evolutions"] as const,
  list: (patientId: string) =>
    [...evolutionKeys.all, "list", patientId] as const,
};

export function useEvolutions(patientId: string) {
  return useQuery({
    queryKey: evolutionKeys.list(patientId),
    queryFn: async () => {
      const result = await listEvolutions(patientId);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

/** The balance shown in the patient header derives from the account movements. */
function invalidateEvolutionData(
  queryClient: ReturnType<typeof useQueryClient>,
  patientId: string,
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: evolutionKeys.list(patientId) }),
    queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) }),
    queryClient.invalidateQueries({ queryKey: patientKeys.lists() }),
    // A fee creates a cargo, so the patient's account tab must refresh too.
    queryClient.invalidateQueries({ queryKey: billingKeys.account(patientId) }),
  ]);
}

/** Resolves with the full ActionResult so the form can map fieldErrors. */
export function useCreateEvolution(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEvolutionPayload) =>
      callAction(() => createEvolution(payload)),
    onSuccess: (result) => {
      if (result.ok) return invalidateEvolutionData(queryClient, patientId);
    },
  });
}

export function useUpdateEvolution(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateEvolutionPayload;
    }) => callAction(() => updateEvolution(id, payload)),
    onSuccess: (result) => {
      if (result.ok) return invalidateEvolutionData(queryClient, patientId);
    },
  });
}

export function useDeleteEvolution(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => callAction(() => deleteEvolution(id)),
    onSuccess: (result) => {
      if (result.ok) return invalidateEvolutionData(queryClient, patientId);
    },
  });
}
