"use client";

import { useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/ui";
import { ProgressRing } from "@/components/ProgressRing";
import { StatusPill } from "@/components/AttentionHero";
import { fetchCheckIn } from "@/lib/api";
import { fetchLiveInfo, sendLive, type LiveInfo, type LiveSendResult } from "@/lib/live-api";
import { MAX_CHECKIN_WORDS, wordCount } from "@/lib/health";
import { fireConfetti } from "@/lib/motion";

type Stage = "training" | "missed" | "drafting" | "draft" | "sending" | "sent";

const SESSIONS_DONE = 3;
const GOAL = "Get stronger and stay consistent";

function Squares({ missed }: { missed: number }) {
  return (
    <div className="flex gap-1.5" aria-label={`${SESSIONS_DONE} sessions attended, ${missed} missed`}>
      {Array.from({ length: SESSIONS_DONE }, (_, i) => (
        <span key={`d${i}`} className="h-6 w-6 bg-ink" />
      ))}
      {Array.from({ length: missed }, (_, i) => (
        <span
          key={`m${i}`}
          className="pop h-6 w-6 border-[3px] border-risk bg-risk-soft"
          style={{ animationDelay: `${i * 180}ms` }}
        />
      ))}
    </div>
  );
}

export default function LiveDemoPage() {
  const [info, setInfo] = useState<LiveInfo | null>(null);
  const [stage, setStage] = useState<Stage>("training");
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | undefined>();
  const [result, setResult] = useState<LiveSendResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLiveInfo().then(setInfo);
  }, []);

  const name = info?.name ?? "Gavin";
  const first = name.split(" ")[0];
  const canSend = !!info && (info.sms || info.email);
  const missed = stage === "training" ? 0 : 2;
  const words = wordCount(text);
  const tooLong = words > MAX_CHECKIN_WORDS;

  async function draft() {
    setStage("drafting");
    setError(null);
    const res = await fetchCheckIn({
      firstName: first,
      goal: GOAL,
      reasons: ["Missed 2 sessions in a row"],
      lastSessionDate: null,
      style: "checkup",
    });
    setText(res.text);
    setNotice(res.notice);
    setStage("draft");
  }

  async function send(e: React.MouseEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    setStage("sending");
    setError(null);
    try {
      const r = await sendLive(text.trim());
      setResult(r);
      setStage("sent");
      fireConfetti(box.left + box.width / 2, box.top);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStage("draft");
    }
  }

  function reset() {
    setStage("training");
    setText("");
    setNotice(undefined);
    setResult(null);
    setError(null);
  }

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader eyebrow="A real text to a real phone" title="Live Demo">
        <button
          type="button"
          onClick={reset}
          className="press border border-line bg-white px-4 py-2 font-semibold hover:border-ink"
        >
          Reset
        </button>
      </PageHeader>

      {info && !canSend && !info.practice && (
        <div className="mb-6 border-l-4 border-amber bg-white px-5 py-4 text-sm text-ink-2">
          Live sending isn&apos;t set up yet, so the Send button is off.
          {info.missing && info.missing.sms.length > 0 && (
            <>
              {" "}Missing in Vercel: <strong>{info.missing.sms.join(", ")}</strong>. Add them, then redeploy.
            </>
          )}
          {info.seen && (
            <div className="mt-2 text-xs text-ink-3">
              Settings this build can see: {info.seen.length ? info.seen.join(", ") : "none"}. If one you added isn&apos;t
              listed, check that Production is ticked on it, then redeploy.
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card
          className={`rise overflow-hidden border-l-[6px] p-6 ${
            stage === "training" ? "border-l-go" : stage === "sent" ? "border-l-volt" : "border-l-risk"
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="eyebrow">Client</div>
              <h2 className="font-display mt-1 text-5xl font-black uppercase leading-none">
                <span className="skew-display">{name}</span>
              </h2>
              <div className="mt-1 text-sm text-ink-3">{GOAL}</div>
              <div className="mt-3">
                <StatusPill status={stage === "training" ? "on-track" : "missed"} />
              </div>
            </div>
            <ProgressRing done={SESSIONS_DONE} goal={SESSIONS_DONE} size={110} />
          </div>

          <div className="mt-6">
            <div className="eyebrow mb-2">Sessions</div>
            <Squares missed={missed} />
            <div className="mt-2 text-sm text-ink-2">
              {missed === 0
                ? `${SESSIONS_DONE} sessions in. Showing up every time.`
                : `${SESSIONS_DONE} sessions in, then missed the last 2.`}
            </div>
          </div>

          {stage === "training" && (
            <button
              type="button"
              onClick={() => setStage("missed")}
              className="press slant-lg font-display mt-6 w-full bg-risk px-4 py-3 text-xl font-black uppercase tracking-wide text-white"
            >
              {first} misses a couple days
            </button>
          )}
          {stage !== "training" && (
            stage === "sent" ? (
              <div className="pop mt-6 border-l-4 border-volt bg-paper px-4 py-3 text-sm font-semibold">
                Check-in sent. The ball&apos;s in {first}&apos;s court.
              </div>
            ) : (
              <div className="pop mt-6 border-l-4 border-risk bg-risk-soft px-4 py-3 text-sm font-semibold text-risk">
                Flagged: {first} missed 2 sessions in a row.
              </div>
            )
          )}
        </Card>

        <Card className="rise p-6">
          <div className="eyebrow">Coach Mike&apos;s check-in</div>

          {(stage === "training" || stage === "missed") && (
            <div className="mt-4">
              <p className="text-ink-2">
                {stage === "training"
                  ? `Nothing to send. ${first} is showing up.`
                  : `Claude writes a short, personal checkup in Coach Mike's voice. You read it before it goes anywhere.`}
              </p>
              <button
                type="button"
                onClick={draft}
                disabled={stage === "training"}
                className="press slant-lg font-display mt-5 w-full bg-ink px-4 py-3 text-xl font-black uppercase tracking-wide text-white disabled:cursor-not-allowed disabled:opacity-30"
              >
                Draft check-in
              </button>
            </div>
          )}

          {stage === "drafting" && (
            <div className="mt-4 space-y-2" aria-live="polite">
              <div className="text-sm font-semibold">Claude is writing...</div>
              <div className="h-4 w-full animate-pulse bg-line" />
              <div className="h-4 w-4/5 animate-pulse bg-line" />
              <div className="h-4 w-2/3 animate-pulse bg-line" />
            </div>
          )}

          {(stage === "draft" || stage === "sending") && (
            <div className="mt-4">
              <textarea
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={stage === "sending"}
                aria-label={`Check-in text to ${first}`}
                className="w-full border border-line bg-paper px-3 py-2.5 text-lg leading-relaxed outline-none focus:border-ink focus:bg-white"
              />
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className={tooLong ? "font-semibold text-risk" : "text-ink-3"}>
                  {words} / {MAX_CHECKIN_WORDS} words
                </span>
                {info?.phone && <span className="text-ink-3">To {info.phone}</span>}
              </div>
              {notice && <div className="mt-2 text-xs text-ink-3">{notice}</div>}
              {error && <div className="mt-2 text-sm font-semibold text-risk">{error}</div>}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={send}
                  disabled={!canSend || tooLong || words === 0 || stage === "sending"}
                  className="press slant-lg font-display flex-1 bg-volt px-6 py-3 text-xl font-black uppercase tracking-wide text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {stage === "sending" ? "Sending..." : `Send to ${first}'s phone`}
                </button>
                <button
                  type="button"
                  onClick={draft}
                  disabled={stage === "sending"}
                  className="press border border-line bg-white px-5 py-3 font-semibold hover:border-ink"
                >
                  Redraft
                </button>
              </div>
            </div>
          )}

          {stage === "sent" && result && (
            <div className="mt-4" aria-live="polite">
              <div className="ml-auto max-w-[90%] bg-volt px-5 py-3 text-lg text-white">{text}</div>
              <div className="pop mt-4 text-2xl font-display font-black uppercase">
                {result.channel === "sms" && `Texted to ${result.to}. Check your phone.`}
                {result.channel === "email" && `Emailed to ${result.to}.`}
                {result.channel === "practice" && "Sent (practice version)"}
              </div>
              <div className="mt-1 text-sm text-ink-3">
                {result.note ??
                  (result.channel === "practice"
                    ? "Nothing was really sent here. The full app texts the real phone."
                    : "From Coach Mike, approved by you.")}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
