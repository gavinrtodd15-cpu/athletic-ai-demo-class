import type { Client, Experience } from "./types";
import type { AppState } from "./state";
import { addDays, fromISODate, toISODate } from "./dates";

export const EXPERIENCE: Experience[] = ["Beginner", "Intermediate", "Advanced"];

export interface ClientForm {
  name: string;
  phone: string;
  goal: string;
  experience: Experience;
  equipment: string;
  trainingDays: number[];
  monthlyPrice: string;
}

export function emptyForm(): ClientForm {
  return {
    name: "",
    phone: "",
    goal: "",
    experience: "Beginner",
    equipment: "",
    trainingDays: [1, 3, 5],
    monthlyPrice: "",
  };
}

export function formFor(c: Client): ClientForm {
  return {
    name: c.name,
    phone: c.phone,
    goal: c.goal,
    experience: c.experience,
    equipment: c.equipment.join(", "),
    trainingDays: c.trainingDays,
    monthlyPrice: String(c.monthlyPrice || ""),
  };
}

/** Returns a problem to show the coach, or null if the form is good to save. */
export function formProblem(f: ClientForm): string | null {
  if (!f.name.trim()) return "Add the client's name.";
  if (f.trainingDays.length === 0) return "Pick at least one training day.";
  const price = Number(f.monthlyPrice || 0);
  if (!Number.isFinite(price) || price < 0) return "Monthly price should be a number, like 300.";
  return null;
}

function fields(f: ClientForm) {
  const days = [...f.trainingDays].sort();
  return {
    name: f.name.trim(),
    phone: f.phone.trim(),
    goal: f.goal.trim(),
    experience: f.experience,
    equipment: f.equipment.split(",").map((s) => s.trim()).filter(Boolean),
    trainingDays: days,
    sessionsPerWeek: days.length,
    monthlyPrice: Math.round(Number(f.monthlyPrice || 0)),
  };
}

export function addClient(state: AppState, f: ClientForm, id: string): AppState {
  const client: Client = {
    id,
    ...fields(f),
    joinedDate: state.today,
    trackFrom: state.today,
    lastReplyDate: state.today,
    rebookedOn: null,
    sessions: [],
  };
  return { ...state, clients: [client, ...state.clients] };
}

export function updateClient(state: AppState, id: string, f: ClientForm): AppState {
  return {
    ...state,
    clients: state.clients.map((c) => (c.id === id ? { ...c, ...fields(f) } : c)),
  };
}

export function removeClient(state: AppState, id: string): AppState {
  const { [id]: _p, ...programs } = state.programs;
  const { [id]: _c, ...checkins } = state.checkins;
  void _p;
  void _c;
  return { ...state, clients: state.clients.filter((c) => c.id !== id), programs, checkins };
}

/** The client replied to a message today: clears the "no reply" flag. */
export function markReplied(state: AppState, id: string): AppState {
  return {
    ...state,
    clients: state.clients.map((c) => (c.id === id ? { ...c, lastReplyDate: state.today } : c)),
  };
}

/** Turns a workout on or off for any day (today or earlier). */
export function toggleWorkout(state: AppState, id: string, date: string): AppState {
  return {
    ...state,
    clients: state.clients.map((c) => {
      if (c.id !== id) return c;
      const done = c.sessions.some((s) => s.date === date && s.status === "completed");
      const rest = c.sessions.filter((s) => s.date !== date);
      return {
        ...c,
        sessions: done ? rest : [...rest, { date, status: "completed" as const }].sort((a, b) => a.date.localeCompare(b.date)),
        // Logging a workout before tracking started moves the start back, so earlier days count.
        trackFrom: !done && c.trackFrom && date < c.trackFrom ? date : c.trackFrom,
      };
    }),
  };
}

/** The last `days` days, oldest first, for the attendance editor. */
export function recentDays(today: string, days: number): string[] {
  const end = fromISODate(today);
  return Array.from({ length: days }, (_, i) => toISODate(addDays(end, i - days + 1)));
}
