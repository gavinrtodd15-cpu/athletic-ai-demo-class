/** Browser side of the live demo. The real phone number and email never reach here. */

export interface LiveInfo {
  name: string;
  sms: boolean;
  email: boolean;
  phone: string | null;
  emailMasked: string | null;
  /** True in the playable practice version, where nothing is really sent. */
  practice?: boolean;
  /** Setting names still missing on the server (names only, never values). */
  missing?: { sms: string[]; email: string[] };
  /** Twilio/Live/Resend setting names this build can see (names only). */
  seen?: string[];
}

export interface LiveSendResult {
  channel: "sms" | "email" | "practice";
  to: string;
  note?: string;
}

export async function fetchLiveInfo(): Promise<LiveInfo> {
  try {
    const res = await fetch("/api/live", { cache: "no-store" });
    if (!res.ok) throw new Error();
    return (await res.json()) as LiveInfo;
  } catch {
    return { name: "Gavin", sms: false, email: false, phone: null, emailMasked: null };
  }
}

export async function sendLive(text: string): Promise<LiveSendResult> {
  const res = await fetch("/api/live", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(35_000),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<LiveSendResult> & { error?: string };
  if (!res.ok || !data.channel) throw new Error(data.error ?? "The message couldn't be sent.");
  return data as LiveSendResult;
}
