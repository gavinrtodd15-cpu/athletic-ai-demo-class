import type { Client } from "./types";
import type { AppState } from "./state";
import { addDays, fromISODate, toISODate } from "./dates";

/** Completed sessions in the last 7 days (today included) against the weekly goal. */
export function weekProgress(client: Client, today: string) {
  const since = toISODate(addDays(fromISODate(today), -6));
  const done = client.sessions.filter(
    (s) => s.status === "completed" && s.date >= since && s.date <= today,
  ).length;
  return { done, goal: Math.max(1, client.sessionsPerWeek) };
}

export function loggedToday(client: Client, today: string): boolean {
  return client.sessions.some((s) => s.date === today && s.status === "completed");
}

/** Records a completed workout today for one client. Safe to call twice. */
export function logWorkout(state: AppState, clientId: string): AppState {
  return {
    ...state,
    clients: state.clients.map((c) => {
      if (c.id !== clientId || loggedToday(c, state.today)) return c;
      const sessions = c.sessions.filter((s) => s.date !== state.today);
      return { ...c, sessions: [...sessions, { date: state.today, status: "completed" as const }] };
    }),
  };
}
