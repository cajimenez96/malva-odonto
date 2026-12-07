"use client";

import { useQuery } from "@tanstack/react-query";

import { listCheckupsDue } from "./checkups";
import {
  getMyCash,
  getMyMonth,
  listMyDay,
  listUnclosedAppointments,
} from "./actions";
import type {
  CashInput,
  CheckupsInput,
  DayRange,
  MonthInput,
  UnclosedInput,
} from "./schemas";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  myDay: (range: DayRange) =>
    [...dashboardKeys.all, "my-day", range.from, range.to] as const,
  unclosed: (input: UnclosedInput) =>
    [...dashboardKeys.all, "unclosed", input.before] as const,
  myCash: (input: CashInput) =>
    [...dashboardKeys.all, "my-cash", input.today, input.monthStart] as const,
  checkups: (input: CheckupsInput) =>
    [...dashboardKeys.all, "checkups", input.cutoff] as const,
  myMonth: (input: MonthInput) =>
    [...dashboardKeys.all, "my-month", input.from, input.to] as const,
};

export function useMyDay(range: DayRange | null) {
  return useQuery({
    queryKey: range ? dashboardKeys.myDay(range) : [...dashboardKeys.all],
    enabled: range !== null,
    queryFn: async () => {
      const result = await listMyDay(range);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

export function useUnclosedAppointments(input: UnclosedInput | null) {
  return useQuery({
    queryKey: input ? dashboardKeys.unclosed(input) : [...dashboardKeys.all],
    enabled: input !== null,
    queryFn: async () => {
      const result = await listUnclosedAppointments(input);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

export function useMyCash(input: CashInput | null) {
  return useQuery({
    queryKey: input ? dashboardKeys.myCash(input) : [...dashboardKeys.all],
    enabled: input !== null,
    queryFn: async () => {
      const result = await getMyCash(input);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

export function useMyMonth(input: MonthInput | null) {
  return useQuery({
    queryKey: input ? dashboardKeys.myMonth(input) : [...dashboardKeys.all],
    enabled: input !== null,
    queryFn: async () => {
      const result = await getMyMonth(input);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

export function useCheckupsDue(input: CheckupsInput | null) {
  return useQuery({
    queryKey: input ? dashboardKeys.checkups(input) : [...dashboardKeys.all],
    enabled: input !== null,
    queryFn: async () => {
      const result = await listCheckupsDue(input);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}
