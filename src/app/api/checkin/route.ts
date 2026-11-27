import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { NextResponse } from "next/server";
import { z } from "zod";
import { CLAUDE_MODEL, claudeErrorResponse, missingKeyResponse } from "@/lib/claude";
import { MAX_CHECKIN_WORDS, wordCount, type CheckInRequest } from "@/lib/health";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You write text messages from Coach Mike, a personal trainer, to his clients. The trainer reviews every message before it is sent.

Coach Mike's voice: casual, upbeat, warm, and direct. He sounds like a real person texting, not a company. He never guilt-trips or lectures.

Write one check-in text to a client who has dropped off. Rules:
- Under ${MAX_CHECKIN_WORDS} words.
- Use the client's first name.
- Do not scold or mention exact counts of missed sessions.
- Offer to reschedule, and make it easy to say yes.
- You may mention their goal in a few words if it fits naturally.
- No medical or injury advice.
- No emojis, no hashtags, no sign-off with his name.`;

const CheckInSchema = z.object({
  message: z.string().describe(`The text message, under ${MAX_CHECKIN_WORDS} words`),
});

function isValidRequest(body: unknown): body is CheckInRequest {
  const b = body as CheckInRequest;
  return (
    !!b &&
    typeof b.firstName === "string" &&
    b.firstName.length > 0 &&
    typeof b.goal === "string" &&
    Array.isArray(b.reasons) &&
    b.reasons.every((r) => typeof r === "string") &&
    (b.lastSessionDate === null || typeof b.lastSessionDate === "string")
  );
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!isValidRequest(body)) {
    return NextResponse.json({ error: "Invalid check-in request." }, { status: 400 });
  }
  const noKey = missingKeyResponse();
  if (noKey) return noKey;

  const userPrompt = [
    `Client first name: ${body.firstName}`,
    `Their goal: ${body.goal}`,
    `Why they're flagged: ${body.reasons.join("; ") || "Dropped off recently"}`,
    `Last session attended or scheduled: ${body.lastSessionDate ?? "Unknown"}`,
  ].join("\n");

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      output_config: { effort: "low", format: betaZodOutputFormat(CheckInSchema) },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userPrompt }],
    });

    if (response.stop_reason === "refusal") {
      return NextResponse.json({ error: "Claude declined to write this message." }, { status: 422 });
    }
    const message = response.parsed_output?.message.trim();
    if (!message) {
      return NextResponse.json({ error: "Claude returned an empty message. Try again." }, { status: 502 });
    }
    return NextResponse.json({ message, words: wordCount(message) });
  } catch (error) {
    return claudeErrorResponse(error);
  }
}
