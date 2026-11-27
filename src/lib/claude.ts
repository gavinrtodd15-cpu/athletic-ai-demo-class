import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

export const CLAUDE_MODEL = "claude-opus-5-5";

/** Returns a 503 response when no key is configured, otherwise null. */
export function missingKeyResponse() {
  if (process.env.ANTHROPIC_API_KEY) return null;
  return NextResponse.json(
    { error: "No Claude API key is set. Add ANTHROPIC_API_KEY to .env.local." },
    { status: 503 },
  );
}

/** Turns an SDK error into a friendly JSON response; rethrows anything unexpected. */
export function claudeErrorResponse(error: unknown) {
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
