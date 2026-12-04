"use client";

import { useEffect } from "react";

import { useOdontogramStore } from "./store";

/**
 * True when the odontogram draft of this patient has unsaved changes.
 * Also warns on page unload (beforeunload). Mounted by the patient page, so it
 * stays active while the user is on another tab (the draft lives in the store).
 */
export function useOdontogramUnsaved(patientId: string): boolean {
  const unsaved = useOdontogramStore(
    (s) => s.dirty && s.patientId === patientId,
  );
  useEffect(() => {
    if (!unsaved) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [unsaved]);
  return unsaved;
}
