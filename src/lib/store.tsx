"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { demoStartState, initialState, type AppState } from "./state";

export type { AppState, Recovery } from "./state";

const STORAGE_KEY = "athletic-ai:v1";

interface StoreValue {
  state: AppState;
  ready: boolean;
  setState: (updater: (prev: AppState) => AppState) => void;
  /** Puts the app back to the start of the demo story. */
  resetDemo: () => void;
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

  const resetDemo = useCallback(() => setRaw(demoStartState()), []);

  const value = useMemo(
    () => ({ state, ready, setState, resetDemo }),
    [state, ready, setState, resetDemo],
  );

  return (
    // Wait for saved data before rendering, so the screen never flashes the wrong state.
    <StoreContext.Provider value={value}>{ready ? children : null}</StoreContext.Provider>
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
