// The playable artifact never signs in, so it never loads or saves coach data.
import type { AppState } from "@/lib/state";
const none = () => Promise.reject(new Error("No accounts in the playable demo."));
export const loadCoachState = none as () => Promise<AppState>;
export const saveChanges = none as (a: AppState, b: AppState) => Promise<void>;
export const withMissedSessions = (s: AppState) => s;
export const stripDerived = (s: AppState) => s;
