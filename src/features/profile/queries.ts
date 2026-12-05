"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { callAction } from "@/lib/action-result";
import { agendaKeys } from "@/features/agenda/queries";

import {
  getMyProfile,
  saveMyWorkingHours,
  updateMyAvatar,
  updateMyProfile,
} from "./actions";
import type {
  UpdateAvatarInput,
  UpdateProfileValues,
  WorkingSlot,
} from "./schemas";

export const profileKeys = {
  all: ["profile"] as const,
  me: () => [...profileKeys.all, "me"] as const,
};

export function useMyProfile() {
  return useQuery({
    queryKey: profileKeys.me(),
    queryFn: async () => {
      const result = await getMyProfile();
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

/** Mutations resolve with the full ActionResult so forms can map fieldErrors. */
export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: UpdateProfileValues) =>
      callAction(() => updateMyProfile(values)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({ queryKey: profileKeys.me() });
      }
    },
  });
}

export function useUpdateMyAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateAvatarInput) =>
      callAction(() => updateMyAvatar(input)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({ queryKey: profileKeys.me() });
      }
    },
  });
}

export function useSaveMyWorkingHours() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slots: WorkingSlot[]) =>
      callAction(() => saveMyWorkingHours(slots)),
    onSuccess: (result) => {
      if (result.ok) {
        // The agenda shades and warns from these hours.
        void queryClient.invalidateQueries({
          queryKey: agendaKeys.workingHours(),
        });
        return queryClient.invalidateQueries({ queryKey: profileKeys.me() });
      }
    },
  });
}
