import type { Program, ProgramRequest } from "@/lib/program";
import type { CheckInRequest } from "@/lib/health";
import { fallbackCheckIn, fallbackProgram } from "@/lib/fallbacks";
export interface Sourced {
  source: "claude" | "fallback";
  notice?: string;
}

/** Playable version: saved examples stand in for the Claude API, with a short pause so it feels live. */
const NOTICE = "Practice version: a saved example stands in for Claude here. No API is called.";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchProgram(req: ProgramRequest, clientId: string): Promise<Program & Sourced> {
  await wait(1600);
  return {
    ...fallbackProgram(req),
    source: "fallback",
    notice: NOTICE,
    clientId,
    status: "draft",
    createdAt: new Date().toISOString(),
    approvedAt: null,
  };
}

export async function fetchCheckIn(req: CheckInRequest): Promise<{ text: string } & Sourced> {
  await wait(1100);
  return { text: fallbackCheckIn(req), source: "fallback", notice: NOTICE };
}
