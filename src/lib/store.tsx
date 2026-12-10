"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { demoStartState, initialState, type AppState } from "./state";
import { useAuth } from "@/lib/auth";
import { loadCoachState, saveChanges, stripDerived, withMissedSessions } from "@/lib/db";

export type { AppState, Recovery } from "./state";

const STORAGE_KEY = "athletic-ai:v1";

export type StoreMode = "demo" | "coach";

interface StoreValue {
  state: AppState;
  ready: boolean;
  /** "coach" is a signed-in coach's real data; "demo" is the sample studio. */
  mode: StoreMode;
  setState: (updater: (prev: AppState) => AppState) => void;
  /** Puts the demo back to the start of its story. Does nothing to real data. */
  resetDemo: () => void;
  /** Set when a change could not be saved to the database. */
  saveError: string | null;
  loadError: string | null;
  reload: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

/** Sample studio for the tradeshow demo, kept in this browser only. */
function useDemoStore(enabled: boolean) {
  const [state, setRaw] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled || ready) return;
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
  }, [enabled, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [state, ready]);

  const setState = useCallback((updater: (prev: AppState) => AppState) => setRaw(updater), []);
  const resetDemo = useCallback(() => setRaw(demoStartState()), []);
  return { state, ready, setState, resetDemo };
}

/** A signed-in coach's real data, saved to the database on every change. */
function useCoachStore(userId: string | null) {
  const [raw, setRawState] = useState<AppState | null>(null);
  const rawRef = useRef<AppState | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    rawRef.current = null;
    setRawState(null);
    setLoadError(null);
    if (!userId) return;
    let cancelled = false;
    loadCoachState()
      .then((s) => {
        if (cancelled) return;
        rawRef.current = s;
        setRawState(s);
      })
      .catch((e: Error) => !cancelled && setLoadError(e.message));
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const state = useMemo(() => (raw ? withMissedSessions(raw) : null), [raw]);

  const setState = useCallback((updater: (prev: AppState) => AppState) => {
    const prev = rawRef.current;
    if (!prev) return;
    const next = stripDerived(updater(withMissedSessions(prev)));
    rawRef.current = next;
    setRawState(next);
    // Save in order, one change at a time.
    queue.current = queue.current
      .then(() => saveChanges(prev, next))
      .then(() => setSaveError(null))
      .catch((e: Error) => {
        console.error("Save failed", e);
        setSaveError("Your last change didn't save. Check your connection, then refresh the page.");
      });
  }, []);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, setState, saveError, loadError, reload };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  // Demo Mode always runs on sample data, even for a signed-in coach.
  const mode: StoreMode = user && !pathname.startsWith("/demo") ? "coach" : "demo";

  const demo = useDemoStore(mode === "demo");
  const coach = useCoachStore(user?.id ?? null);

  const value = useMemo<StoreValue>(() => {
    if (mode === "coach") {
      return {
        state: coach.state ?? initialState(),
        ready: !!coach.state,
        mode,
        setState: coach.setState,
        resetDemo: () => {},
        saveError: coach.saveError,
        loadError: coach.loadError,
        reload: coach.reload,
      };
    }
    return {
      state: demo.state,
      ready: demo.ready,
      mode,
      setState: demo.setState,
      resetDemo: demo.resetDemo,
      saveError: null,
      loadError: null,
      reload: () => {},
    };
  }, [mode, coach, demo]);

  if (mode === "coach" && coach.loadError) {
    return (
      <StoreContext.Provider value={value}>
        <div className="mx-auto max-w-xl py-20 text-center">
          <div className="font-display text-3xl font-black uppercase">Couldn&apos;t load your clients</div>
          <p className="mt-3 text-ink-2">{coach.loadError}</p>
          <button
            onClick={coach.reload}
            className="slant mt-6 bg-volt px-6 py-2.5 font-bold uppercase text-white"
          >
            Try again
          </button>
        </div>
      </StoreContext.Provider>
    );
  }

  return (
    // Wait for saved data before rendering, so the screen never flashes the wrong state.
    <StoreContext.Provider value={value}>{value.ready ? children : null}</StoreContext.Provider>
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
