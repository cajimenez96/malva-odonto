"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createAppointment, listAppointments, listDoctors } from "./actions";
import type { AppointmentRange, CreateAppointmentPayload } from "./schemas";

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

/** Resolves with the full ActionResult so the dialog can map fieldErrors. */
export function useCreateAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAppointmentPayload) =>
      createAppointment(payload),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({
          queryKey: agendaKeys.appointments(),
        });
      }
    },
  });
}
