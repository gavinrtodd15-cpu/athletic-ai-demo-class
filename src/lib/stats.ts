import type { Client } from "./types";

export function completedCount(c: Client): number {
  return c.sessions.filter((s) => s.status === "completed").length;
}

export function attendanceRate(c: Client): number | null {
  if (c.sessions.length === 0) return null;
  return completedCount(c) / c.sessions.length;
}

/** Number of scheduled sessions missed in a row, counting back from the latest. */
export function consecutiveMisses(c: Client): number {
  let n = 0;
  for (let i = c.sessions.length - 1; i >= 0; i--) {
    if (c.sessions[i].status !== "missed") break;
    n++;
  }
  return n;
}

export function lastSession(c: Client) {
  return c.sessions.length ? c.sessions[c.sessions.length - 1] : null;
}

export function totalMonthlyRevenue(clients: Client[]): number {
  return clients.reduce((sum, c) => sum + c.monthlyPrice, 0);
}
