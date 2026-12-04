"use client";

import { useQuery } from "@tanstack/react-query";

import { listAppointments, listDoctors } from "./actions";
import type { AppointmentRange } from "./schemas";

export const agendaKeys = {
  all: ["agenda"] as const,
  appointments: () => [...agendaKeys.all, "appointments"] as const,
  range: (range: AppointmentRange) =>
    [...agendaKeys.appointments(), range.from, range.to] as const,
  doctors: () => [...agendaKeys.all, "doctors"] as const,
};

export function useAppointments(range: AppointmentRange) {
  return useQuery({
    queryKey: agendaKeys.range(range),
    queryFn: async () => {
      const result = await listAppointments(range);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    placeholderData: (previous) => previous,
  });
}

export function useDoctors() {
  return useQuery({
    queryKey: agendaKeys.doctors(),
    queryFn: async () => {
      const result = await listDoctors();
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
