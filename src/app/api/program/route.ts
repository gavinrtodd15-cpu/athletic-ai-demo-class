import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { NextResponse } from "next/server";
import { ProgramSchema, type ProgramRequest } from "@/lib/program";
import {
  CLAUDE_MODEL,
  PROGRAM_DEADLINE_MS,
  callWithDeadline,
  fallbackNotice,
  hasApiKey,
} from "@/lib/claude";
import { fallbackProgram } from "@/lib/fallbacks";
import { coachFromRequest } from "@/lib/supabase";

export const runtime = "nodejs";

const systemPrompt = (coach: string) => `You draft training programs for ${coach}, a personal trainer. A trainer reviews and approves every program before a client sees it.

Write a 4-week program that fits the client's goal, experience level, available equipment, and number of sessions per week.

Rules:
- Use progressive overload: each week should build on the last (more sets, reps, load, or harder variations). Week 4 can be a lighter deload week only if it suits the goal.
- Each week has exactly one training day per session the client does each week. Use 4 to 6 exercises per day.
- Only use the equipment listed. Keep exercise names standard and recognizable.
- Match the volume and exercise complexity to the experience level.
- Do not give medical, injury, rehab, nutrition-for-a-condition, or pain-related advice. Do not diagnose anything or suggest treatment.
- If anything in the client's goal or notes touches on health, medical conditions, injuries, pain, pregnancy, medication, or age-related risk, do not program around it yourself. Add a short, plain-language item to healthFlags so the trainer can review it personally. If nothing applies, return an empty healthFlags list.
- Write plainly. No emojis.`;

function buildUserPrompt(req: ProgramRequest): string {
  return [
    `Client: ${req.name}`,
    `Goal: ${req.goal}`,
    `Experience level: ${req.experience}`,
    `Sessions per week: ${req.sessionsPerWeek} (${req.trainingDays})`,
    `Equipment available: ${req.equipment}`,
    `Trainer notes: ${req.notes.trim() || "None"}`,
  ].join("\n");
}

function isValidRequest(body: unknown): body is ProgramRequest {
  const b = body as ProgramRequest;
  return (
    !!b &&
    typeof b.name === "string" &&
    typeof b.goal === "string" &&
    typeof b.experience === "string" &&
    typeof b.sessionsPerWeek === "number" &&
    b.sessionsPerWeek >= 1 &&
    b.sessionsPerWeek <= 7 &&
    typeof b.trainingDays === "string" &&
    typeof b.equipment === "string" &&
    typeof b.notes === "string"
  );
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!isValidRequest(body)) {
    return NextResponse.json({ error: "Invalid program request." }, { status: 400 });
  }

  const fallback = (reason: string) =>
    NextResponse.json({
      program: fallbackProgram(body),
      source: "fallback",
      notice: fallbackNotice(reason),
    });

  if (!hasApiKey()) return fallback("no Claude API key is set");
  // Live Claude drafts are for signed-in coaches; the public demo uses saved examples.
  const coach = await coachFromRequest(request);
  if (!coach) return fallback("live drafts need a coach account");

  const client = new Anthropic();
  const result = await callWithDeadline(PROGRAM_DEADLINE_MS, (signal) =>
    client.beta.messages.parse(
      {
        model: CLAUDE_MODEL,
        max_tokens: 16000,
        // Low effort keeps the booth demo quick; program drafting doesn't need deep reasoning.
        output_config: { effort: "low", format: betaZodOutputFormat(ProgramSchema) },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: systemPrompt(coach.coachName),
        messages: [{ role: "user", content: buildUserPrompt(body) }],
      },
      { signal, maxRetries: 1 },
    ),
  );

  if (!result.ok) return fallback(result.reason);
  const response = result.value;
  if (response.stop_reason === "refusal") return fallback("Claude declined this request");
  const program = response.parsed_output;
  if (!program || program.weeks.length === 0) return fallback("Claude's reply couldn't be read");
  return NextResponse.json({ program, source: "claude" });
}
