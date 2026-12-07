"use client";

import { callAction } from "@/lib/action-result";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { patientKeys } from "@/features/patients/queries";

import {
  addManualCharge,
  correctMovement,
  getAccount,
  registerPayment,
  voidMovement,
} from "./actions";
import type {
  AddChargePayload,
  CorrectMovementPayload,
  RegisterPaymentPayload,
  VoidMovementPayload,
} from "./schemas";

export const billingKeys = {
  all: ["billing"] as const,
  account: (patientId: string) =>
    [...billingKeys.all, "account", patientId] as const,
};

export function useAccount(patientId: string) {
  return useQuery({
    queryKey: billingKeys.account(patientId),
    queryFn: async () => {
      const result = await getAccount(patientId);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

/** The header balance badge and the /pacientes list derive from the same movements. */
function invalidateBillingData(
  queryClient: ReturnType<typeof useQueryClient>,
  patientId: string,
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: billingKeys.account(patientId) }),
    queryClient.invalidateQueries({ queryKey: patientKeys.detail(patientId) }),
    queryClient.invalidateQueries({ queryKey: patientKeys.lists() }),
  ]);
}

/** Resolve with the full ActionResult so forms can map fieldErrors. */
export function useRegisterPayment(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterPaymentPayload) =>
      callAction(() => registerPayment(payload)),
    onSuccess: (result) => {
      if (result.ok) return invalidateBillingData(queryClient, patientId);
    },
  });
}

export function useAddManualCharge(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddChargePayload) =>
      callAction(() => addManualCharge(payload)),
    onSuccess: (result) => {
      if (result.ok) return invalidateBillingData(queryClient, patientId);
    },
  });
}

export function useVoidMovement(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: VoidMovementPayload) =>
      callAction(() => voidMovement(payload)),
    onSuccess: (result) => {
      if (result.ok) return invalidateBillingData(queryClient, patientId);
    },
  });
}

export function useCorrectMovement(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CorrectMovementPayload) =>
      callAction(() => correctMovement(payload)),
    onSuccess: (result) => {
      if (result.ok) return invalidateBillingData(queryClient, patientId);
    },
  });
}
