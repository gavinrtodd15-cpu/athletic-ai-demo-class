"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";

/**
 * Lets a booth visitor get one real sample text. Only renders when the server
 * has Twilio configured. The number lives in component state just long enough
 * to send, then is cleared; it is never saved to the app's stored data.
 */
export function SampleTextCard() {
  const [config, setConfig] = useState<{ enabled: boolean; text: string } | null>(null);
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/sample-text")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  if (!config?.enabled) return null;

  async function send() {
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/sample-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, consent }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "The text couldn't be sent.");
      setStatus("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("idle");
    } finally {
      // Forget the number as soon as the request is done, whatever happened.
      setPhone("");
      setConsent(false);
    }
  }

  return (
    <Card className="p-8">
      <div className="eyebrow">Optional</div>
      <h2 className="font-display mt-1 text-4xl font-extrabold uppercase">Get a sample text</h2>
      <p className="mt-2 max-w-2xl text-ink-2">
        See what a check-in from Coach Mike feels like on your own phone. You&apos;ll get this one
        message:
      </p>
      <blockquote className="mt-3 max-w-2xl rounded-xl bg-paper px-5 py-4 text-[0.95rem]">
        {config.text}
      </blockquote>

      {status === "sent" ? (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <div className="rounded-lg bg-ok-soft px-4 py-3 font-semibold text-ok">
            Sent. Check your phone. Your number was not saved.
          </div>
          <button
            type="button"
            onClick={() => setStatus("idle")}
            className="rounded-lg border border-line px-5 py-3 font-semibold hover:border-ink"
          >
            Send to another phone
          </button>
        </div>
      ) : (
        <form
          className="mt-6 max-w-2xl space-y-4"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label className="block">
            <span className="eyebrow block">Mobile number</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="off"
              name="demo-phone"
              placeholder="(555) 123-4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 w-full max-w-sm rounded-lg border border-line bg-paper px-4 py-3 text-lg outline-none focus:border-ink focus:bg-white"
            />
          </label>
          <label className="flex items-start gap-3 text-[0.95rem]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-ink"
            />
            <span>
              I agree to receive <strong>one</strong> demo text message from Athletic AI at this
              number. It&apos;s a one-time sample, not a subscription, and there are no follow-ups.
              Message and data rates may apply. Athletic AI uses the number only to send this text
              and does not store it. Our text provider, Twilio, keeps a standard delivery record.
            </span>
          </label>
          {error && <div className="text-sm font-semibold text-risk">{error}</div>}
          <button
            type="submit"
            disabled={!consent || phone.trim().length < 7 || status === "sending"}
            className="rounded-xl bg-ink px-8 py-4 text-lg font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
          >
            {status === "sending" ? "Sending..." : "Send Sample Text"}
          </button>
        </form>
      )}
    </Card>
  );
}
