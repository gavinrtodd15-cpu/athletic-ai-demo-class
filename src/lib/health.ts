import type { Client } from "./types";
import { consecutiveMisses, lastSession } from "./stats";
import { daysBetween, fromISODate } from "./dates";

export const MISSED_IN_A_ROW_THRESHOLD = 2;
export const NO_REPLY_DAYS_THRESHOLD = 7;

export interface RiskAssessment {
  client: Client;
  atRisk: boolean;
  /** Was at risk, then replied and booked back in. */
  rebooked: boolean;
  missedInARow: number;
  daysSinceReply: number | null;
  reasons: string[];
}

export function assessClient(client: Client, today: string): RiskAssessment {
  const missedInARow = consecutiveMisses(client);
  const daysSinceReply =
    client.lastReplyDate === null ? null : daysBetween(client.lastReplyDate, fromISODate(today));

  const reasons: string[] = [];
  if (missedInARow >= MISSED_IN_A_ROW_THRESHOLD) {
    reasons.push(`Missed ${missedInARow} sessions in a row`);
  }
  if (daysSinceReply === null || daysSinceReply >= NO_REPLY_DAYS_THRESHOLD) {
    reasons.push(
      daysSinceReply === null ? "Has never replied" : `No reply in ${daysSinceReply} days`,
    );
  }
  const last = client.sessions[client.sessions.length - 1];
  const rebooked = !!client.rebookedOn && (!last || client.rebookedOn >= last.date);
  if (rebooked) {
    return { client, atRisk: false, rebooked, missedInARow, daysSinceReply, reasons: [] };
  }
  return { client, atRisk: reasons.length > 0, rebooked, missedInARow, daysSinceReply, reasons };
}

/** At-risk clients first (highest monthly value first), then everyone else by name. */
export function assessAll(clients: Client[], today: string): RiskAssessment[] {
  return clients
    .map((c) => assessClient(c, today))
    .sort((a, b) => {
      if (a.atRisk !== b.atRisk) return a.atRisk ? -1 : 1;
      if (a.atRisk) return b.client.monthlyPrice - a.client.monthlyPrice;
      return a.client.name.localeCompare(b.client.name);
    });
}

export type CheckInStatus = "draft" | "sent";

export interface CheckIn {
  clientId: string;
  text: string;
  status: CheckInStatus;
  draftedAt: string;
  sentAt: string | null;
  source?: "claude" | "fallback";
  notice?: string;
}

export interface SentMessage {
  id: string;
  clientId: string;
  clientName: string;
  phone: string;
  text: string;
  sentAt: string;
  kind: "check-in";
}

/** What the browser sends to /api/checkin. */
export interface CheckInRequest {
  firstName: string;
  goal: string;
  reasons: string[];
  lastSessionDate: string | null;
  /** "checkup": a personal how-are-you text, used for the live demo client. */
  style?: "checkup";
  /** Signed-in coach's name, so the text sounds like them. */
  coachName?: string;
}

export function checkInRequestFor(a: RiskAssessment): CheckInRequest {
  return {
    firstName: a.client.name.split(" ")[0],
    goal: a.client.goal,
    reasons: a.reasons,
    lastSessionDate: lastSession(a.client)?.date ?? null,
  };
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export const MAX_CHECKIN_WORDS = 40;
