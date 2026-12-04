"use client";

import { create } from "zustand";

import { emptyTooth, isEmptyTooth, normalizeOdontogram } from "./schemas";
import type {
  FaceCondition,
  OdontogramData,
  ToothFace,
  ToothState,
  ToothWholeStatus,
} from "./types";

export type Tool =
  | "caries"
  | "restauracion"
  | "sellador"
  | "extraccion_indicada"
  | "ausente"
  | "conducto"
  | "corona"
  | "implante"
  | "borrar";

const FACE_TOOLS = ["caries", "restauracion", "sellador"] as const;

function isFaceTool(t: Tool): t is (typeof FACE_TOOLS)[number] {
  return (FACE_TOOLS as readonly string[]).includes(t);
}

const serialize = (d: OdontogramData) => JSON.stringify(normalizeOdontogram(d));

type State = {
  /** Patient the draft belongs to; the draft resets when it changes. */
  patientId: string | null;
  tool: Tool;
  saved: OdontogramData;
  draft: OdontogramData;
  dirty: boolean;
  setTool: (tool: Tool) => void;
  /** Loads server state; keeps an unsaved draft when reloading the same patient. */
  load: (patientId: string, saved: OdontogramData) => void;
  applyToFace: (key: string, face: ToothFace) => void;
  clearTooth: (key: string) => void;
  markSaved: (saved: OdontogramData) => void;
  discard: () => void;
};

function withTooth(
  draft: OdontogramData,
  key: string,
  next: ToothState,
): OdontogramData {
  const copy = { ...draft };
  if (isEmptyTooth(next)) delete copy[key];
  else copy[key] = next;
  return copy;
}

export const useOdontogramStore = create<State>()((set, get) => ({
  patientId: null,
  tool: "caries",
  saved: {},
  draft: {},
  dirty: false,
  setTool: (tool) => set({ tool }),
  load: (patientId, saved) => {
    const s = get();
    if (s.patientId === patientId && s.dirty) {
      set({ saved, dirty: serialize(s.draft) !== serialize(saved) });
      return;
    }
    // Only reset the active tool when switching patients; a refetch of the
    // same patient (e.g. right after saving) must keep the user's tool.
    const tool = s.patientId === patientId ? s.tool : "caries";
    set({ patientId, saved, draft: saved, dirty: false, tool });
  },
  applyToFace: (key, face) => {
    const { tool, draft, saved } = get();
    const current = draft[key] ?? emptyTooth();
    let next: ToothState;
    if (tool === "borrar") {
      next = { ...current, faces: { ...current.faces, [face]: null } };
    } else if (isFaceTool(tool)) {
      const value: FaceCondition = current.faces[face] === tool ? null : tool;
      next = { ...current, faces: { ...current.faces, [face]: value } };
    } else {
      const status: ToothWholeStatus = current.status === tool ? "sano" : tool;
      next = { ...current, status };
    }
    const nextDraft = withTooth(draft, key, next);
    set({
      draft: nextDraft,
      dirty: serialize(nextDraft) !== serialize(saved),
    });
  },
  clearTooth: (key) => {
    const { draft, saved } = get();
    const nextDraft = withTooth(draft, key, emptyTooth());
    set({
      draft: nextDraft,
      dirty: serialize(nextDraft) !== serialize(saved),
    });
  },
  markSaved: (saved) => set({ saved, draft: saved, dirty: false }),
  discard: () => set((s) => ({ draft: s.saved, dirty: false })),
}));
