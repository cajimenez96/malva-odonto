"use client";

import { useQuery } from "@tanstack/react-query";

import {
  listDebtors,
  listMyPaymentsToday,
  listTodayAppointments,
  listTomorrowPending,
} from "./actions";
import type { SecretaryRange } from "./schemas";

export const secretaryKeys = {
  all: ["dashboard", "secretary"] as const,
  today: (r: SecretaryRange) =>
    [...secretaryKeys.all, "today", r.from, r.to] as const,
  tomorrow: (r: SecretaryRange) =>
    [...secretaryKeys.all, "tomorrow", r.from, r.to] as const,
  payments: (r: SecretaryRange) =>
    [...secretaryKeys.all, "payments", r.from, r.to] as const,
  debtors: () => [...secretaryKeys.all, "debtors"] as const,
};

export function useTodayAppointments(range: SecretaryRange | null) {
  return useQuery({
    queryKey: range ? secretaryKeys.today(range) : secretaryKeys.all,
    enabled: range !== null,
    queryFn: async () => {
      const result = await listTodayAppointments(range);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

export function useTomorrowPending(range: SecretaryRange | null) {
  return useQuery({
    queryKey: range ? secretaryKeys.tomorrow(range) : secretaryKeys.all,
    enabled: range !== null,
    queryFn: async () => {
      const result = await listTomorrowPending(range);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

export function useMyPaymentsToday(range: SecretaryRange | null) {
  return useQuery({
    queryKey: range ? secretaryKeys.payments(range) : secretaryKeys.all,
    enabled: range !== null,
    queryFn: async () => {
      const result = await listMyPaymentsToday(range);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

export function useDebtors() {
  return useQuery({
    queryKey: secretaryKeys.debtors(),
    queryFn: async () => {
      const result = await listDebtors();
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}
