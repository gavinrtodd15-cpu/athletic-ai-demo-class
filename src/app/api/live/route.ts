import { NextResponse } from "next/server";
import { liveConfig, maskEmail, maskPhone, sendEmail, sendSms } from "@/lib/live-server";

export const runtime = "nodejs";

const MAX_CHARS = 320;

// Every send goes to the same person, so cap the total, not per visitor.
// (In-memory, so it resets when the server restarts. Enough to stop a runaway loop.)
const sends: number[] = [];
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_HOUR = 15;

function overLimit(): boolean {
  const now = Date.now();
  while (sends.length && now - sends[0] > WINDOW_MS) sends.shift();
  if (sends.length >= MAX_PER_HOUR) return true;
  sends.push(now);
  return false;
}

/** What the page may know: the name and masked contact details, never the real ones. */
export async function GET() {
  const c = liveConfig();
  const sms = !!(c.twilio && c.phone);
  const email = !!(c.resend && c.email);
  return NextResponse.json({
    name: c.name,
    sms,
    email,
    phone: c.phone ? maskPhone(c.phone) : null,
    emailMasked: c.email ? maskEmail(c.email) : null,
  });
}

export async function POST(request: Request) {
  const c = liveConfig();
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > MAX_CHARS) {
    return NextResponse.json({ error: "The message is empty or too long." }, { status: 400 });
  }
  if (!(c.twilio && c.phone) && !(c.resend && c.email)) {
    return NextResponse.json(
      { error: "Live sending isn't set up yet. Add the Twilio or Resend keys first." },
      { status: 503 },
    );
  }
  if (overLimit()) {
    return NextResponse.json({ error: "Send limit reached for this hour. Try again later." }, { status: 429 });
  }

  if (await sendSms(c, text)) {
    return NextResponse.json({ channel: "sms", to: maskPhone(c.phone!) });
  }
  if (await sendEmail(c, text)) {
    return NextResponse.json({
      channel: "email",
      to: maskEmail(c.email!),
      note: c.twilio && c.phone ? "The text didn't go through, so it went by email instead." : undefined,
    });
  }
  return NextResponse.json({ error: "Neither the text nor the email went through." }, { status: 502 });
}
