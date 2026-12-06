"use client";

import { useQuery } from "@tanstack/react-query";

import { listMyDay, listUnclosedAppointments } from "./actions";
import type { DayRange, UnclosedInput } from "./schemas";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  myDay: (range: DayRange) =>
    [...dashboardKeys.all, "my-day", range.from, range.to] as const,
  unclosed: (input: UnclosedInput) =>
    [...dashboardKeys.all, "unclosed", input.before] as const,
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
