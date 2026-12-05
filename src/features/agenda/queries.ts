"use client";

import { callAction } from "@/lib/action-result";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createAppointment,
  deleteAppointment,
  hasAppointmentEvolution,
  listAppointments,
  listDoctors,
  listWorkingHours,
  updateAppointment,
} from "./actions";
import type {
  AppointmentRange,
  CreateAppointmentPayload,
  UpdateAppointmentPayload,
} from "./schemas";

export const agendaKeys = {
  all: ["agenda"] as const,
  appointments: () => [...agendaKeys.all, "appointments"] as const,
  range: (range: AppointmentRange) =>
    [...agendaKeys.appointments(), range.from, range.to] as const,
  doctors: () => [...agendaKeys.all, "doctors"] as const,
  workingHours: () => [...agendaKeys.all, "working-hours"] as const,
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

export function useWorkingHours() {
  return useQuery({
    queryKey: agendaKeys.workingHours(),
    queryFn: async () => {
      const result = await listWorkingHours();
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
      callAction(() => createAppointment(payload)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({
          queryKey: agendaKeys.appointments(),
        });
      }
    },
  });
}

export function useUpdateAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateAppointmentPayload;
    }) => callAction(() => updateAppointment(id, payload)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({
          queryKey: agendaKeys.appointments(),
        });
      }
    },
  });
}

export function useDeleteAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => callAction(() => deleteAppointment(id)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({
          queryKey: agendaKeys.appointments(),
        });
      }
    },
  });
}

/** Resolves with the full ActionResult; used right after marking an appointment "atendido". */
export function useCheckAppointmentEvolution() {
  return useMutation({
    mutationFn: (appointmentId: string) =>
      callAction(() => hasAppointmentEvolution(appointmentId)),
  });
}
