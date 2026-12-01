/**
 * Live demo: one real client (Gavin) whose phone number and email live only in
 * server environment variables. The browser never sees them, and the send route
 * only ever texts this one configured number.
 */

const TWILIO_API_BASE = process.env.TWILIO_API_BASE ?? "https://api.twilio.com";
const RESEND_API_BASE = process.env.RESEND_API_BASE ?? "https://api.resend.com";

export interface LiveConfig {
  name: string;
  phone: string | null;
  email: string | null;
  twilio: { sid: string; token: string; from: string } | null;
  resend: { key: string; from: string } | null;
}

/** Normalize a setting name so stray spaces, quotes, backticks or lower case from a paste still match. */
function normName(k: string): string {
  return k.toUpperCase().replace(/[^A-Z0-9_]/g, "");
}

/** Strip whitespace and wrapping quotes or backticks that sometimes come along with a pasted value. */
function cleanValue(v: string): string {
  return v.trim().replace(/^[`'"]+|[`'"]+$/g, "").trim();
}

/** Other names people commonly use for the same setting. */
const ALIASES: Record<string, string[]> = {
  TWILIO_ACCOUNT_SID: ["TWILIO_SID", "TWILIO_ACCOUNT_ID", "ACCOUNT_SID", "TWILIO_ACCOUNTSID"],
  TWILIO_AUTH_TOKEN: ["TWILIO_TOKEN", "AUTH_TOKEN"],
  TWILIO_FROM_NUMBER: ["TWILIO_PHONE_NUMBER", "TWILIO_NUMBER", "TWILIO_FROM", "TWILIO_PHONE"],
  LIVE_CLIENT_PHONE: ["CLIENT_PHONE", "LIVE_PHONE", "LIVE_CLIENT_NUMBER", "GAVIN_PHONE", "MY_PHONE", "TO_NUMBER", "TWILIO_TO_NUMBER"],
  LIVE_CLIENT_EMAIL: ["CLIENT_EMAIL", "LIVE_EMAIL", "GAVIN_EMAIL", "MY_EMAIL"],
  RESEND_API_KEY: ["RESEND_KEY"],
};

/** Read a setting by its exact name, a forgiving match on the name, or a common alias. */
export function env(name: string): string | undefined {
  const exact = process.env[name];
  if (exact && cleanValue(exact)) return cleanValue(exact);
  const wanted = new Set([name, ...(ALIASES[name] ?? [])].map(normName));
  for (const [k, v] of Object.entries(process.env)) {
    if (v && wanted.has(normName(k)) && cleanValue(v)) return cleanValue(v);
  }
  return undefined;
}

/** Names (never values) of TWILIO_/LIVE_/RESEND_ settings this build can see, to spot a typo or wrong environment. */
export function visibleSettingNames(): string[] {
  return Object.keys(process.env)
    .filter((k) => /^(TWILIO|LIVE|RESEND)/.test(normName(k)) && !/^TWILIO_API_BASE$|^RESEND_API_BASE$/.test(k))
    .map((k) => JSON.stringify(k))
    .sort();
}

/** Names (never values) of the settings live sending still needs, for the setup message on the page. */
export function missingSettings(): { sms: string[]; email: string[] } {
  const has = (k: string) => !!env(k);
  const sms = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER", "LIVE_CLIENT_PHONE"].filter((k) => !has(k));
  if (has("LIVE_CLIENT_PHONE") && !toE164(env("LIVE_CLIENT_PHONE")!)) sms.push("LIVE_CLIENT_PHONE (format: +15551234567)");
  if (has("TWILIO_FROM_NUMBER") && !toE164(env("TWILIO_FROM_NUMBER")!)) sms.push("TWILIO_FROM_NUMBER (format: +15551234567)");
  const email = ["RESEND_API_KEY", "LIVE_CLIENT_EMAIL"].filter((k) => !has(k));
  return { sms, email };
}

export function liveConfig(): LiveConfig {
  const sid = env("TWILIO_ACCOUNT_SID");
  const token = env("TWILIO_AUTH_TOKEN");
  const from = toE164(env("TWILIO_FROM_NUMBER") ?? "");
  const resendKey = env("RESEND_API_KEY");
  return {
    name: env("LIVE_CLIENT_NAME") || "Gavin",
    phone: toE164(env("LIVE_CLIENT_PHONE") ?? ""),
    email: env("LIVE_CLIENT_EMAIL") || null,
    twilio: sid && token && from ? { sid, token, from } : null,
    resend: resendKey
      ? { key: resendKey, from: env("RESEND_FROM") || "Coach Mike <onboarding@resend.dev>" }
      : null,
  };
}

/** US numbers in common formats, or a full +country number. Returns E.164 or null. */
export function toE164(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  if (trimmed.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

export function maskPhone(e164: string): string {
  return `•••-•••-${e164.slice(-4)}`;
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  return `${user.slice(0, 1)}•••@${domain ?? ""}`;
}

/** Twilio's error code from the last failed text, e.g. 21608 = number not verified on a trial account. */
export let lastSmsError: string | null = null;

export async function sendSms(config: LiveConfig, body: string): Promise<boolean> {
  if (!config.twilio || !config.phone) return false;
  const { sid, token, from } = config.twilio;
  try {
    const res = await fetch(`${TWILIO_API_BASE}/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: config.phone, From: from, Body: body }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      // Log the status and Twilio's error code only, never the number.
      const data = (await res.json().catch(() => ({}))) as { code?: number };
      lastSmsError = data.code ? `Twilio error ${data.code}` : `Twilio HTTP ${res.status}`;
      console.warn(`Twilio send failed: HTTP ${res.status}, code ${data.code ?? "unknown"}`);
    }
    return res.ok;
  } catch {
    console.warn("Twilio send failed: no response");
    return false;
  }
}

export async function sendEmail(config: LiveConfig, body: string): Promise<boolean> {
  if (!config.resend || !config.email) return false;
  try {
    const res = await fetch(`${RESEND_API_BASE}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.resend.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: config.resend.from,
        to: [config.email],
        subject: "Checking in from Coach Mike",
        text: body,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) console.warn(`Resend send failed: HTTP ${res.status}`);
    return res.ok;
  } catch {
    console.warn("Resend send failed: no response");
    return false;
  }
}
