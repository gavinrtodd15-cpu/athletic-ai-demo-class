import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  CHECKIN_DEADLINE_MS,
  CLAUDE_MODEL,
  callWithDeadline,
  fallbackNotice,
  hasApiKey,
} from "@/lib/claude";
import { fallbackCheckIn } from "@/lib/fallbacks";
import { coachFromRequest } from "@/lib/supabase";
import { MAX_CHECKIN_WORDS, wordCount, type CheckInRequest } from "@/lib/health";

export const runtime = "nodejs";

const systemPrompt = (coach: string) => `You write text messages from ${coach}, a personal trainer, to their clients. The trainer reviews every message before it is sent.

${coach}'s voice: casual, upbeat, warm, and direct. He sounds like a real person texting, not a company. He never guilt-trips or lectures.

Write one check-in text to a client who has dropped off. Rules:
- Under ${MAX_CHECKIN_WORDS} words.
- Use the client's first name.
- Do not scold or mention exact counts of missed sessions.
- Offer to reschedule, and make it easy to say yes.
- You may mention their goal in a few words if it fits naturally.
- No medical or injury advice.
- No emojis, no hashtags, no sign-off with their name.`;

const CHECKUP_ADDENDUM = `

This client knows their coach well. Write it as a personal checkup, the way a friend who coaches them would text: start with their first name, say you noticed they missed a couple days, and ask if everything is alright. Make it clear there's no pressure. End by offering to hold their next spot. Never make it about money or guilt.`;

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
    (b.lastSessionDate === null || typeof b.lastSessionDate === "string") &&
    (b.style === undefined || b.style === "checkup") &&
    (b.coachName === undefined || typeof b.coachName === "string")
  );
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!isValidRequest(body)) {
    return NextResponse.json({ error: "Invalid check-in request." }, { status: 400 });
  }

  const fallback = (reason: string) => {
    const message = fallbackCheckIn(body);
    return NextResponse.json({
      message,
      words: wordCount(message),
      source: "fallback",
      notice: fallbackNotice(reason),
    });
  };

  if (!hasApiKey()) return fallback("no Claude API key is set");
  // Live Claude drafts are for signed-in coaches; the public demo uses saved examples.
  const coach = await coachFromRequest(request);
  if (!coach) return fallback("live drafts need a coach account");

  const userPrompt = [
    `Client first name: ${body.firstName}`,
    `Their goal: ${body.goal}`,
    `Why they're flagged: ${body.reasons.join("; ") || "Dropped off recently"}`,
    `Last session attended or scheduled: ${body.lastSessionDate ?? "Unknown"}`,
  ].join("\n");

  const client = new Anthropic();
  const result = await callWithDeadline(CHECKIN_DEADLINE_MS, (signal) =>
    client.beta.messages.parse(
      {
        model: CLAUDE_MODEL,
        max_tokens: 16000,
        output_config: { effort: "low", format: betaZodOutputFormat(CheckInSchema) },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system:
          systemPrompt(coach.coachName) + (body.style === "checkup" ? CHECKUP_ADDENDUM : ""),
        messages: [{ role: "user", content: userPrompt }],
      },
      { signal, maxRetries: 1 },
    ),
  );

  if (!result.ok) return fallback(result.reason);
  if (result.value.stop_reason === "refusal") return fallback("Claude declined this request");
  const message = result.value.parsed_output?.message.trim();
  if (!message) return fallback("Claude returned an empty message");
  if (wordCount(message) > MAX_CHECKIN_WORDS) return fallback("Claude's draft ran over 40 words");
  return NextResponse.json({ message, words: wordCount(message), source: "claude" });
}
