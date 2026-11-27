"use client";

import type { Program, ProgramContent, ProgramRequest } from "./program";
import type { CheckInRequest } from "./health";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data;
}

/** Asks Claude for a 4-week program and returns it as an unapproved draft. */
export async function fetchProgram(req: ProgramRequest, clientId: string): Promise<Program> {
  const data = await postJson<{ program?: ProgramContent }>("/api/program", req);
  if (!data.program) throw new Error("Claude did not return a program.");
  return {
    ...data.program,
    clientId,
    status: "draft",
    createdAt: new Date().toISOString(),
    approvedAt: null,
  };
}

/** Asks Claude for a short check-in text. */
export async function fetchCheckIn(req: CheckInRequest): Promise<string> {
  const data = await postJson<{ message?: string }>("/api/checkin", req);
  if (!data.message) throw new Error("Claude did not return a message.");
  return data.message;
}
