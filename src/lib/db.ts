"use client";

import type { Client, Experience, Session } from "./types";
import type { Program } from "./program";
import type { CheckIn, SentMessage } from "./health";
import type { AppState } from "./state";
import { HISTORY_DAYS } from "./data";
import { addDays, fromISODate, startOfToday, toISODate } from "./dates";
import { supabase } from "./supabase";

/*
 * A coach's data lives in Supabase. Only completed workouts are stored;
 * missed sessions are worked out from each client's training days, so a
 * coach never has to log a no-show by hand.
 */

interface ClientRow {
  id: string;
  name: string;
  phone: string;
  goal: string;
  experience: Experience;
  equipment: string[];
  sessions_per_week: number;
  training_days: number[];
  monthly_price: number;
  joined_date: string;
  track_from: string;
  last_reply_date: string | null;
  rebooked_on: string | null;
}

function toRow(c: Client): ClientRow {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    goal: c.goal,
    experience: c.experience,
    equipment: c.equipment,
    sessions_per_week: c.sessionsPerWeek,
    training_days: c.trainingDays,
    monthly_price: c.monthlyPrice,
    joined_date: c.joinedDate,
    track_from: c.trackFrom ?? c.joinedDate,
    last_reply_date: c.lastReplyDate,
    rebooked_on: c.rebookedOn ?? null,
  };
}

function fromRow(r: ClientRow, sessions: Session[]): Client {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    goal: r.goal,
    experience: r.experience,
    equipment: r.equipment ?? [],
    sessionsPerWeek: r.sessions_per_week,
    trainingDays: r.training_days ?? [],
    monthlyPrice: Number(r.monthly_price),
    joinedDate: r.joined_date,
    trackFrom: r.track_from,
    lastReplyDate: r.last_reply_date,
    rebookedOn: r.rebooked_on,
    sessions,
  };
}

function check<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message);
  return res;
}

/** Loads everything for the signed-in coach. Row-level security limits it to their own rows. */
export async function loadCoachState(): Promise<AppState> {
  const db = supabase();
  const [clients, sessions, programs, checkins, messages] = await Promise.all([
    db.from("ai_clients").select("*").order("created_at", { ascending: false }),
    db.from("ai_workouts").select("client_id, date"),
    db.from("ai_programs").select("client_id, data"),
    db.from("ai_checkins").select("client_id, data"),
    db.from("ai_messages").select("data").order("sent_at", { ascending: false }),
  ]).then((all) => all.map(check));

  const byClient = new Map<string, Session[]>();
  for (const s of (sessions.data ?? []) as { client_id: string; date: string }[]) {
    const list = byClient.get(s.client_id) ?? [];
    list.push({ date: s.date, status: "completed" });
    byClient.set(s.client_id, list);
  }

  return {
    today: toISODate(startOfToday()),
    clients: ((clients.data ?? []) as ClientRow[]).map((r) =>
      fromRow(r, (byClient.get(r.id) ?? []).sort((a, b) => a.date.localeCompare(b.date))),
    ),
    programs: Object.fromEntries(
      ((programs.data ?? []) as { client_id: string; data: Program }[]).map((p) => [p.client_id, p.data]),
    ),
    checkins: Object.fromEntries(
      ((checkins.data ?? []) as { client_id: string; data: CheckIn }[]).map((c) => [c.client_id, c.data]),
    ),
    messageLog: ((messages.data ?? []) as { data: SentMessage }[]).map((m) => m.data),
    recoveries: [],
  };
}

/** Adds the missed sessions implied by each client's schedule (not stored). */
export function withMissedSessions(state: AppState): AppState {
  const today = fromISODate(state.today);
  const windowStart = toISODate(addDays(today, -HISTORY_DAYS));
  return {
    ...state,
    clients: state.clients.map((c) => {
      const from = [c.trackFrom ?? c.joinedDate, windowStart].sort().pop()!;
      const done = new Set(c.sessions.filter((s) => s.status === "completed").map((s) => s.date));
      const missed: Session[] = [];
      for (let d = fromISODate(from); toISODate(d) < state.today; d = addDays(d, 1)) {
        const iso = toISODate(d);
        if (c.trainingDays.includes(d.getDay()) && !done.has(iso)) missed.push({ date: iso, status: "missed" });
      }
      const sessions = [...c.sessions.filter((s) => s.status === "completed"), ...missed]
        .filter((s) => s.date >= windowStart)
        .sort((a, b) => a.date.localeCompare(b.date));
      return { ...c, sessions };
    }),
  };
}

/** Keeps only what is stored: completed workouts. */
export function stripDerived(state: AppState): AppState {
  return {
    ...state,
    clients: state.clients.map((c) => ({
      ...c,
      sessions: c.sessions.filter((s) => s.status === "completed"),
    })),
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Writes the difference between two coach states to the database. */
export async function saveChanges(prev: AppState, next: AppState): Promise<void> {
  const db = supabase();
  const prevClients = new Map(prev.clients.map((c) => [c.id, c]));
  const nextIds = new Set(next.clients.map((c) => c.id));

  const removed = prev.clients.filter((c) => !nextIds.has(c.id)).map((c) => c.id);
  if (removed.length) check(await db.from("ai_clients").delete().in("id", removed));

  const changed = next.clients.filter((c) => {
    const p = prevClients.get(c.id);
    return !p || !same(toRow(p), toRow(c));
  });
  if (changed.length) check(await db.from("ai_clients").upsert(changed.map(toRow)));

  for (const c of next.clients) {
    const before = new Set(
      (prevClients.get(c.id)?.sessions ?? []).filter((s) => s.status === "completed").map((s) => s.date),
    );
    const after = new Set(c.sessions.filter((s) => s.status === "completed").map((s) => s.date));
    const add = [...after].filter((d) => !before.has(d));
    const drop = [...before].filter((d) => !after.has(d));
    if (add.length) {
      check(await db.from("ai_workouts").upsert(add.map((date) => ({ client_id: c.id, date }))));
    }
    if (drop.length) {
      check(await db.from("ai_workouts").delete().eq("client_id", c.id).in("date", drop));
    }
  }

  for (const [table, before, after] of [
    ["ai_programs", prev.programs, next.programs],
    ["ai_checkins", prev.checkins, next.checkins],
  ] as const) {
    const upserts = Object.entries(after)
      .filter(([id, v]) => nextIds.has(id) && !same(before[id], v))
      .map(([client_id, data]) => ({ client_id, data, updated_at: new Date().toISOString() }));
    if (upserts.length) check(await db.from(table).upsert(upserts));
    const gone = Object.keys(before).filter((id) => !(id in after) && nextIds.has(id));
    if (gone.length) check(await db.from(table).delete().in("client_id", gone));
  }

  const known = new Set(prev.messageLog.map((m) => m.id));
  const newMessages = next.messageLog.filter((m) => !known.has(m.id));
  if (newMessages.length) {
    check(
      await db.from("ai_messages").upsert(
        newMessages.map((m) => ({
          id: m.id,
          client_id: nextIds.has(m.clientId) ? m.clientId : null,
          sent_at: m.sentAt,
          data: m,
        })),
      ),
    );
  }
}
