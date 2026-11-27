import Anthropic from "@anthropic-ai/sdk";

export const CLAUDE_MODEL = "claude-opus-5-5";

/** How long each route waits for Claude before switching to a pre-written answer. */
export const PROGRAM_DEADLINE_MS = 35_000;
export const CHECKIN_DEADLINE_MS = 15_000;

export type ResponseSource = "claude" | "fallback";

export function hasApiKey(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

/**
 * Runs a Claude call with an overall deadline (covering retries). Resolves to
 * the call's result, or to a short reason string when it timed out or failed.
 */
export async function callWithDeadline<T>(
  ms: number,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; reason: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return { ok: true, value: await run(controller.signal) };
  } catch (error) {
    if (controller.signal.aborted || error instanceof Anthropic.APIUserAbortError) {
      return { ok: false, reason: "Claude took too long" };
    }
    if (error instanceof Anthropic.AuthenticationError) return { ok: false, reason: "the API key was rejected" };
    if (error instanceof Anthropic.RateLimitError) return { ok: false, reason: "Claude is rate limited" };
    if (error instanceof Anthropic.APIConnectionError) return { ok: false, reason: "Claude couldn't be reached" };
    if (error instanceof Anthropic.APIError) return { ok: false, reason: `Claude returned an error (${error.status})` };
    console.error("Unexpected Claude error", error);
    return { ok: false, reason: "something went wrong calling Claude" };
  } finally {
    clearTimeout(timer);
  }
}

export function fallbackNotice(reason: string): string {
  return `Showing a saved example because ${reason}.`;
}
