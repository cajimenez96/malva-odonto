"use client";

import { addDays, addWeeks, startOfDay } from "date-fns";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { AgendaFilter, AgendaView } from "./schemas";

type AgendaState = {
  view: AgendaView;
  date: Date;
  filter: AgendaFilter;
  /** True once the persisted filter was read from localStorage (avoids SSR mismatch). */
  hydrated: boolean;
  setView: (view: AgendaView) => void;
  setFilter: (filter: AgendaFilter) => void;
  goToday: () => void;
  goPrev: () => void;
  goNext: () => void;
  setDate: (date: Date) => void;
};

/** Only `filter` is persisted; skipHydration + manual rehydrate keeps SSR and client in sync. */
export const useAgendaStore = create<AgendaState>()(
  persist(
    (set) => ({
      view: "week",
      date: startOfDay(new Date()),
      filter: "all",
      hydrated: false,
      setView: (view) => set({ view }),
      setFilter: (filter) => set({ filter }),
      goToday: () => set({ date: startOfDay(new Date()) }),
      goPrev: () =>
        set((s) => ({
          date: s.view === "day" ? addDays(s.date, -1) : addWeeks(s.date, -1),
        })),
      goNext: () =>
        set((s) => ({
          date: s.view === "day" ? addDays(s.date, 1) : addWeeks(s.date, 1),
        })),
      setDate: (date) => set({ date: startOfDay(date) }),
    }),
    {
      name: "malva-agenda",
      partialize: (state) => ({ filter: state.filter }),
      skipHydration: true,
    },
  ),
);
