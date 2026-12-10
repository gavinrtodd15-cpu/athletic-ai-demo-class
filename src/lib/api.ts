"use client";

import type { Program, ProgramContent, ProgramRequest } from "./program";
import type { CheckInRequest } from "./health";
import { fallbackCheckIn, fallbackProgram } from "./fallbacks";
import { accessToken } from "@/lib/auth";

/** Browser-side limits, a little longer than the server's own deadlines. */
const PROGRAM_CLIENT_TIMEOUT_MS = 42_000;
const CHECKIN_CLIENT_TIMEOUT_MS = 20_000;

export interface Sourced {
  source: "claude" | "fallback";
  /** Short note shown when a saved example was used instead of Claude. */
  notice?: string;
}

async function postJson<T>(url: string, body: unknown, timeoutMs: number): Promise<T> {
  const token = await accessToken().catch(() => null);
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data;
}

const OFFLINE_NOTICE = "Showing a saved example because the app server didn't answer in time.";

/** Gets a 4-week program draft. Never throws: falls back to a saved example. */
export async function fetchProgram(req: ProgramRequest, clientId: string): Promise<Program & Sourced> {
  let content: ProgramContent;
  let meta: Sourced;
  try {
    const data = await postJson<{ program?: ProgramContent } & Partial<Sourced>>(
      "/api/program",
      req,
      PROGRAM_CLIENT_TIMEOUT_MS,
    );
    if (!data.program) throw new Error("No program returned.");
    content = data.program;
    meta = { source: data.source ?? "claude", notice: data.notice };
  } catch {
    content = fallbackProgram(req);
    meta = { source: "fallback", notice: OFFLINE_NOTICE };
  }
  return {
    ...content,
    ...meta,
    clientId,
    status: "draft",
    createdAt: new Date().toISOString(),
    approvedAt: null,
  };
}

/** Gets a short check-in text. Never throws: falls back to a saved example. */
export async function fetchCheckIn(req: CheckInRequest): Promise<{ text: string } & Sourced> {
  try {
    const data = await postJson<{ message?: string } & Partial<Sourced>>(
      "/api/checkin",
      req,
      CHECKIN_CLIENT_TIMEOUT_MS,
    );
    if (!data.message) throw new Error("No message returned.");
    return { text: data.message, source: data.source ?? "claude", notice: data.notice };
  } catch {
    return { text: fallbackCheckIn(req), source: "fallback", notice: OFFLINE_NOTICE };
  }
}
