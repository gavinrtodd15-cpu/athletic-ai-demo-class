import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Optional live demo text via Twilio. The visitor's number is used once to
 * send the message and is never written anywhere by this app: no database,
 * no file, no log line, and it is not returned in the response.
 */

const SAMPLE_TEXT =
  "Hey, it's Coach Mike! Missed you this week. Life gets busy, no stress. Want to grab a time Thursday or Saturday to get back on track? " +
  "(Sample text from the Athletic AI demo. This is the only message you'll get.)";

const TWILIO_API_BASE = process.env.TWILIO_API_BASE ?? "https://api.twilio.com";

function twilioConfig() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  return sid && token && from ? { sid, token, from } : null;
}

/** Accepts US numbers in common formats, or a full +country number. Returns E.164 or null. */
function toE164(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

// Simple per-visitor throttle so the booth can't be used to spam. Keyed by IP, never by phone number.
const recentByIp = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
// Booth visitors share one device, so allow a steady flow but stop runaway use.
const MAX_PER_WINDOW = 20;

function throttled(ip: string): boolean {
  const now = Date.now();
  const hits = (recentByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) {
    recentByIp.set(ip, hits);
    return true;
  }
  hits.push(now);
  recentByIp.set(ip, hits);
  return false;
}

export async function GET() {
  return NextResponse.json({ enabled: twilioConfig() !== null, text: SAMPLE_TEXT });
}

export async function POST(request: Request) {
  const config = twilioConfig();
  if (!config) {
    return NextResponse.json({ error: "Live texts are not set up for this demo." }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as { phone?: unknown; consent?: unknown } | null;
  if (body?.consent !== true) {
    return NextResponse.json({ error: "Please agree to receive the demo text first." }, { status: 400 });
  }
  const to = typeof body.phone === "string" ? toE164(body.phone) : null;
  if (!to) {
    return NextResponse.json({ error: "That doesn't look like a valid mobile number." }, { status: 400 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (throttled(ip)) {
    return NextResponse.json({ error: "Too many demo texts from this device. Try again later." }, { status: 429 });
  }

  try {
    const res = await fetch(`${TWILIO_API_BASE}/2010-04-01/Accounts/${config.sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.sid}:${config.token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: config.from, Body: SAMPLE_TEXT }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      // Don't echo Twilio's error body: it can include the destination number.
      return NextResponse.json({ error: "The text couldn't be sent. Check the number and try again." }, { status: 502 });
    }
    return NextResponse.json({ sent: true });
  } catch {
    return NextResponse.json({ error: "The text service didn't respond. Try again." }, { status: 502 });
  }
}
