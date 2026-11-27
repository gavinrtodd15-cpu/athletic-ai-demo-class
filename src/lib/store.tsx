"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Client } from "./types";
import type { Program } from "./program";
import type { CheckIn, SentMessage } from "./health";
import { buildClients } from "./data";
import { startOfToday, toISODate } from "./dates";

const STORAGE_KEY = "athletic-ai:v1";

export interface AppState {
  /** The app's notion of "today" (demo mode can move it forward). */
  today: string;
  clients: Client[];
  /** Latest program per client id (draft until the trainer approves it). */
  programs: Record<string, Program>;
  /** Current check-in per at-risk client id. */
  checkins: Record<string, CheckIn>;
  /** Every message the trainer approved and sent, newest first. */
  messageLog: SentMessage[];
}

function initialState(): AppState {
  const today = startOfToday();
  return { today: toISODate(today), clients: buildClients(today), programs: {}, checkins: {}, messageLog: [] };
}

interface StoreValue {
  state: AppState;
  ready: boolean;
  setState: (updater: (prev: AppState) => AppState) => void;
  resetAll: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setRaw] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);

  // Load saved state after mount so server and client render the same markup.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AppState;
        if (parsed?.clients?.length) setRaw({ ...initialState(), ...parsed });
      }
    } catch {
      // Storage unavailable or corrupt; fall back to fresh demo data.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage failures; the demo still works in memory.
    }
  }, [state, ready]);

  const setState = useCallback(
    (updater: (prev: AppState) => AppState) => setRaw(updater),
    [],
  );

  const resetAll = useCallback(() => setRaw(initialState()), []);

  const value = useMemo(
    () => ({ state, ready, setState, resetAll }),
    [state, ready, setState, resetAll],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
