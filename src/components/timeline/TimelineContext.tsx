"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import { useStore } from "zustand";
import {
  createTimelineStore,
  type TimelineState,
  type TimelineStore,
} from "./store";
import { useShallow } from "zustand/shallow";

const TimelineContext = createContext<TimelineStore | null>(null);

export function TimelineProvider({
  children,
  initialDuration,
}: {
  children: ReactNode;
  initialDuration?: number;
}) {
  const storeRef = useRef<TimelineStore>(null);
  if (!storeRef.current) {
    storeRef.current = createTimelineStore(initialDuration);
  }
  return (
    <TimelineContext.Provider value={storeRef.current}>
      {children}
    </TimelineContext.Provider>
  );
}

export function useTimelineStore<T>(selector: (state: TimelineState) => T): T {
  const store = useContext(TimelineContext);
  if (!store)
    throw new Error("useTimelineStore must be used inside TimelineProvider");
  return useStore(store, useShallow(selector));
}

export function useTimelineStoreApi(): TimelineStore {
  const store = useContext(TimelineContext);
  if (!store)
    throw new Error("useTimelineStoreApi must be used inside TimelineProvider");
  return store;
}
