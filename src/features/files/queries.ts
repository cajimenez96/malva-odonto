"use client";

import { callAction } from "@/lib/action-result";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { deletePatientFile, listPatientFiles } from "./actions";

export const fileKeys = {
  all: ["patient-files"] as const,
  list: (patientId: string) => [...fileKeys.all, "list", patientId] as const,
  signedUrl: (fileId: string, download = false) =>
    [...fileKeys.all, "signed-url", fileId, download] as const,
};

export function usePatientFiles(patientId: string) {
  return useQuery({
    queryKey: fileKeys.list(patientId),
    queryFn: async () => {
      const result = await listPatientFiles(patientId);
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
  });
}

async function fetchSignedUrl(fileId: string, download: boolean) {
  const query = new URLSearchParams({ fileId });
  if (download) query.set("download", "1");
  const response = await fetch(`/api/files/signed-url?${query}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("No se pudo obtener el archivo");
  const body = (await response.json()) as { url: string };
  return body.url;
}

/** Signed URLs live 15 min server-side; refresh the cached one after 10. */
export function useSignedUrl(fileId: string, enabled = true, download = false) {
  return useQuery({
    queryKey: fileKeys.signedUrl(fileId, download),
    queryFn: () => fetchSignedUrl(fileId, download),
    enabled,
    staleTime: 10 * 60 * 1000,
    gcTime: 12 * 60 * 1000,
    retry: false,
  });
}

export function useDeletePatientFile(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => callAction(() => deletePatientFile(id)),
    onSuccess: (result) => {
      if (result.ok) {
        return queryClient.invalidateQueries({
          queryKey: fileKeys.list(patientId),
        });
      }
    },
  });
}
