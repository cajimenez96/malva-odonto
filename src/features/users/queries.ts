"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { callAction } from "@/lib/action-result";

import {
  createUser,
  listUsers,
  resetUserPassword,
  setUserActive,
  updateUser,
} from "./actions";
import type {
  CreateUserFormValues,
  ResetUserPasswordValues,
  UpdateUserFormValues,
} from "./schemas";

export const userKeys = {
  all: ["users"] as const,
  list: () => [...userKeys.all, "list"] as const,
};

export function useUsers() {
  return useQuery({
    queryKey: userKeys.list(),
    queryFn: async () => {
      const result = await listUsers();
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

/** Mutations resolve with the full ActionResult so forms can map fieldErrors. */
export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateUserFormValues) =>
      callAction(() => createUser(values)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({ queryKey: userKeys.list() });
      }
    },
  });
}

export function useUpdateUser(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: UpdateUserFormValues) =>
      callAction(() => updateUser(id, values)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({ queryKey: userKeys.list() });
      }
    },
  });
}

export function useSetUserActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; isActive: boolean }) =>
      callAction(() => setUserActive(vars.id, vars.isActive)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({ queryKey: userKeys.list() });
      }
    },
  });
}

export function useResetUserPassword() {
  return useMutation({
    mutationFn: (values: ResetUserPasswordValues) =>
      callAction(() => resetUserPassword(values)),
  });
}
