import type { Client, Session } from "./types";
import type { Program } from "./program";
import type { CheckIn, SentMessage } from "./health";
import { HISTORY_DAYS, buildClients } from "./data";
import { addDays, fromISODate, startOfToday, toISODate } from "./dates";

export interface Recovery {
  clientId: string;
  clientName: string;
  amount: number;
  /** Simulated date the client rebooked (yyyy-mm-dd). */
  date: string;
}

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
  /** At-risk clients who replied and rebooked after a check-in. */
  recoveries: Recovery[];
}

export const DEMO_CLIENT_ID = "sarah-chen";
export const JUMP_DAYS = 21;
export const DEMO_REPLY =
  "Yes! Sorry, work has been crazy. Thanks for checking in. Put me down for this week, I am in.";

export function initialState(): AppState {
  const today = startOfToday();
  return {
    today: toISODate(today),
    clients: buildClients(today),
    programs: {},
    checkins: {},
    messageLog: [],
    recoveries: [],
  };
}

/** Same sample data, but Sarah hasn't signed up yet. */
export function demoStartState(): AppState {
  const s = initialState();
  return { ...s, clients: s.clients.filter((c) => c.id !== DEMO_CLIENT_ID) };
}

/** Step 1: Sarah signs up today. */
export function addDemoClient(state: AppState): AppState {
  if (state.clients.some((c) => c.id === DEMO_CLIENT_ID)) return state;
  const today = fromISODate(state.today);
  const sarah = buildClients(today).find((c) => c.id === DEMO_CLIENT_ID);
  if (!sarah) return state;
  return { ...state, clients: [sarah, ...state.clients] };
}

function sessionsBetween(client: Client, from: Date, days: number): Session[] {
  const out: Session[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i);
    if (client.trainingDays.includes(day.getDay())) {
      out.push({ date: toISODate(day), status: "completed" });
    }
  }
  return out;
}

/**
 * Step 3: move the calendar forward 3 weeks. Everyone keeps training and
 * replying, except Sarah, who misses her last 2 sessions and goes quiet.
 */
export function jumpThreeWeeks(state: AppState): AppState {
  // Only jump once per run, even if the button is double-clicked.
  const demo = state.clients.find((c) => c.id === DEMO_CLIENT_ID);
  // A workout logged today doesn't count as having jumped already.
  if (!demo || demo.sessions.some((s) => s.date < state.today)) return state;
  const from = fromISODate(state.today);
  const newToday = addDays(from, JUMP_DAYS);
  const windowStart = toISODate(addDays(newToday, -HISTORY_DAYS));

  const clients = state.clients.map((c, i) => {
    const have = new Set(c.sessions.map((s) => s.date));
    const added = sessionsBetween(c, from, JUMP_DAYS).filter((s) => !have.has(s.date));
    const isDemo = c.id === DEMO_CLIENT_ID;
    if (isDemo) {
      added.slice(-2).forEach((s) => (s.status = "missed"));
    }
    const sessions = [...c.sessions, ...added].filter((s) => s.date >= windowStart);
    const replyDaysAgo = isDemo ? 4 : 1 + (i % 3);
    return {
      ...c,
      sessions,
      lastReplyDate: toISODate(addDays(newToday, -replyDaysAgo)),
      rebookedOn: null,
    };
  });

  return { ...state, today: toISODate(newToday), clients };
}

/** Step 5: the client replies to the check-in and books back in. */
export function recordRecovery(state: AppState, clientId: string): AppState {
  const client = state.clients.find((c) => c.id === clientId);
  if (!client || state.recoveries.some((r) => r.clientId === clientId && r.date === state.today)) {
    return state;
  }
  return {
    ...state,
    clients: state.clients.map((c) =>
      c.id === clientId ? { ...c, lastReplyDate: state.today, rebookedOn: state.today } : c,
    ),
    recoveries: [
      ...state.recoveries,
      { clientId, clientName: client.name, amount: client.monthlyPrice, date: state.today },
    ],
  };
}

/** Revenue recovered in the same calendar month as the app's "today". */
export function revenueSavedThisMonth(state: AppState): number {
  const month = state.today.slice(0, 7);
  return state.recoveries
    .filter((r) => r.date.slice(0, 7) === month)
    .reduce((n, r) => n + r.amount, 0);
}
