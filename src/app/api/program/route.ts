import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { NextResponse } from "next/server";
import { ProgramSchema, type ProgramRequest } from "@/lib/program";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You draft training programs for Coach Mike, a personal trainer. A trainer reviews and approves every program before a client sees it.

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

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "No Claude API key is set. Add ANTHROPIC_API_KEY to .env.local." },
      { status: 503 },
    );
  }

  const client = new Anthropic();

  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      // Low effort keeps the booth demo quick; program drafting doesn't need deep reasoning.
      output_config: { effort: "low", format: betaZodOutputFormat(ProgramSchema) },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildUserPrompt(body) }],
    });

    if (response.stop_reason === "refusal") {
      return NextResponse.json(
        { error: "Claude declined to draft this program. Try rewording the notes." },
        { status: 422 },
      );
    }
    if (!response.parsed_output) {
      return NextResponse.json(
        { error: "Claude's reply could not be read as a program. Try again." },
        { status: 502 },
      );
    }
    return NextResponse.json({ program: response.parsed_output });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: "The Claude API key was rejected." }, { status: 502 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        { error: "Claude is rate limited right now. Try again in a moment." },
        { status: 503 },
      );
    }
    if (error instanceof Anthropic.APIError) {
      return NextResponse.json(
        { error: `Claude API error (${error.status ?? "network"}).` },
        { status: 502 },
      );
    }
    throw error;
  }
}
