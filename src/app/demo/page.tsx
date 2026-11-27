"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Badge, Card } from "@/components/ui";
import { AttendanceStrip } from "@/components/AttendanceStrip";
import { ProgramView } from "@/components/ProgramView";
import { SampleTextCard } from "@/components/SampleTextCard";
import { fetchCheckIn, fetchProgram } from "@/lib/api";
import { programRequestFor } from "@/lib/program";
import {
  MAX_CHECKIN_WORDS,
  assessClient,
  checkInRequestFor,
  wordCount,
  type SentMessage,
} from "@/lib/health";
import {
  DEMO_CLIENT_ID,
  DEMO_REPLY,
  addDemoClient,
  jumpThreeWeeks,
  recordRecovery,
  revenueSavedThisMonth,
} from "@/lib/state";
import { formatDays, formatMoney, fromISODate } from "@/lib/dates";

const STEPS = [
  { title: "Sarah signs up", detail: "A new client joins Coach Mike's roster." },
  { title: "Program built and approved", detail: "Claude drafts 4 weeks. Mike approves." },
  { title: "Jump 3 weeks", detail: "Sarah misses her last 2 sessions." },
  { title: "Check-in drafted", detail: "Claude writes the text. Mike sends it." },
  { title: "Sarah rebooks", detail: "Revenue at risk is saved." },
];

function useCountUp(target: number, ms = 1200) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(begin + (target - begin) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-xl bg-ink px-8 py-4 text-lg font-semibold text-white transition-colors hover:bg-black disabled:cursor-wait disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-lg font-semibold">
      <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-line border-t-ink" />
      {label}
    </div>
  );
}

export default function DemoPage() {
  const { state, setState, resetDemo, ready } = useStore();
  const [busy, setBusy] = useState<null | "program" | "checkin">(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped on reset so a Claude reply that lands after a reset is ignored.
  const runId = useRef(0);

  const sarah = state.clients.find((c) => c.id === DEMO_CLIENT_ID);
  const program = state.programs[DEMO_CLIENT_ID];
  const checkin = state.checkins[DEMO_CLIENT_ID];
  const recovered = state.recoveries.some((r) => r.clientId === DEMO_CLIENT_ID);
  const saved = revenueSavedThisMonth(state);
  const shownSaved = useCountUp(saved);

  const step = !sarah
    ? 0
    : program?.status !== "approved"
      ? 1
      : sarah.sessions.length === 0
        ? 2
        : checkin?.status !== "sent"
          ? 3
          : !recovered
            ? 4
            : 5;

  // Step 5: Sarah's reply arrives a moment after the check-in is sent.
  useEffect(() => {
    if (step !== 4) return;
    const t = setTimeout(() => setState((s) => recordRecovery(s, DEMO_CLIENT_ID)), 2500);
    return () => clearTimeout(t);
  }, [step, setState]);

  function reset() {
    runId.current += 1;
    setError(null);
    setBusy(null);
    resetDemo();
  }

  async function buildProgram() {
    if (!sarah) return;
    setBusy("program");
    setError(null);
    const run = runId.current;
    try {
      const draft = await fetchProgram(programRequestFor(sarah), sarah.id);
      if (run !== runId.current) return;
      setState((s) => ({ ...s, programs: { ...s.programs, [sarah.id]: draft } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function draftCheckIn() {
    if (!sarah) return;
    setBusy("checkin");
    setError(null);
    try {
      const run = runId.current;
      const { text, source, notice } = await fetchCheckIn(
        checkInRequestFor(assessClient(sarah, state.today)),
      );
      if (run !== runId.current) return;
      setState((s) => ({
        ...s,
        checkins: {
          ...s.checkins,
          [DEMO_CLIENT_ID]: {
            clientId: DEMO_CLIENT_ID,
            text,
            source,
            notice,
            status: "draft",
            draftedAt: new Date().toISOString(),
            sentAt: null,
          },
        },
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  function sendCheckIn() {
    if (!sarah || !checkin) return;
    const sentAt = new Date().toISOString();
    const entry: SentMessage = {
      id: `${DEMO_CLIENT_ID}-${sentAt}`,
      clientId: DEMO_CLIENT_ID,
      clientName: sarah.name,
      phone: sarah.phone,
      text: checkin.text.trim(),
      sentAt,
      kind: "check-in",
    };
    setState((s) =>
      s.checkins[DEMO_CLIENT_ID]?.status === "sent"
        ? s
        : {
            ...s,
            checkins: {
              ...s.checkins,
              [DEMO_CLIENT_ID]: { ...checkin, text: entry.text, status: "sent", sentAt },
            },
            messageLog: [entry, ...s.messageLog],
          },
    );
  }

  const dateLabel = fromISODate(state.today).toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
  });

  const assessment = sarah ? assessClient(sarah, state.today) : null;
  const words = checkin ? wordCount(checkin.text) : 0;

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-8 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-stretch">
        <div className="rounded-2xl bg-volt px-8 py-6">
          <div className="text-[0.8rem] font-semibold uppercase tracking-[0.16em] text-ink/70">
            At-risk revenue saved this month
          </div>
          <div className="font-display mt-1 text-7xl font-black leading-none lg:text-8xl">
            {formatMoney(shownSaved)}
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-2xl bg-ink px-8 py-6 text-white">
          <div>
            <div className="text-[0.8rem] font-semibold uppercase tracking-[0.16em] text-white/50">
              Demo Mode
            </div>
            <div className="font-display mt-1 text-3xl font-bold uppercase">{dateLabel}</div>
          </div>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-white/30 px-5 py-2.5 font-semibold hover:bg-white hover:text-ink"
          >
            Reset demo
          </button>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <Card className="h-fit p-3">
          <ol>
            {STEPS.map((s, i) => {
              const done = i < step;
              const current = i === step;
              return (
                <li
                  key={s.title}
                  className={`flex gap-4 rounded-lg px-3 py-3.5 ${current ? "bg-paper" : ""}`}
                >
                  <span
                    className={`font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-bold ${
                      done
                        ? "bg-ink text-volt"
                        : current
                          ? "bg-volt text-ink"
                          : "border border-line text-ink-3"
                    }`}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <span>
                    <span className={`block font-semibold ${!done && !current ? "text-ink-3" : ""}`}>
                      {s.title}
                    </span>
                    <span className="block text-sm text-ink-3">{s.detail}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>

        <div className="min-w-0 space-y-6">
          {error && (
            <div className="rounded-xl border border-risk bg-risk-soft px-6 py-4 text-risk">
              <div className="font-semibold">That step didn&apos;t work</div>
              <div className="mt-1 text-sm">{error}</div>
            </div>
          )}

          {ready && step === 0 && (
            <Card className="p-8">
              <div className="eyebrow">Step 1</div>
              <h2 className="font-display mt-1 text-5xl font-extrabold uppercase">New sign-up</h2>
              <p className="mt-3 max-w-2xl text-lg text-ink-2">
                Sarah Chen just signed up with Coach Mike. Beginner, 3 sessions a week, full gym
                access. Her goal: build overall strength and confidence in the gym.
              </p>
              <div className="mt-6">
                <PrimaryButton onClick={() => setState(addDemoClient)}>Sign Sarah up</PrimaryButton>
              </div>
            </Card>
          )}

          {step === 1 && sarah && (
            <>
              {!program && (
                <Card className="p-8">
                  <div className="eyebrow">Step 2</div>
                  <h2 className="font-display mt-1 text-5xl font-extrabold uppercase">
                    Build Sarah&apos;s program
                  </h2>
                  <p className="mt-3 max-w-2xl text-lg text-ink-2">
                    {sarah.experience}, {sarah.sessionsPerWeek}x a week ({formatDays(sarah.trainingDays)}),{" "}
                    {sarah.equipment.join(", ").toLowerCase()}. Claude drafts 4 weeks with progressive
                    overload. Nothing reaches Sarah until Mike approves it.
                  </p>
                  <div className="mt-6">
                    {busy === "program" ? (
                      <Loading label="Claude is drafting 4 weeks..." />
                    ) : (
                      <PrimaryButton onClick={buildProgram}>Build Program</PrimaryButton>
                    )}
                  </div>
                </Card>
              )}
              {program && (
                <ProgramView
                  key={program.createdAt}
                  client={sarah}
                  program={program}
                  onChange={(next) =>
                    setState((s) => ({ ...s, programs: { ...s.programs, [next.clientId]: next } }))
                  }
                />
              )}
            </>
          )}

          {step === 2 && sarah && (
            <Card className="p-8">
              <div className="eyebrow">Step 3</div>
              <h2 className="font-display mt-1 text-5xl font-extrabold uppercase">
                Program approved and sent
              </h2>
              <p className="mt-3 max-w-2xl text-lg text-ink-2">
                Sarah has her 4-week plan. Now skip ahead three weeks. She starts strong, then life
                gets busy and she misses her last two sessions.
              </p>
              <div className="mt-6">
                <PrimaryButton onClick={() => setState(jumpThreeWeeks)}>Jump 3 Weeks</PrimaryButton>
              </div>
            </Card>
          )}

          {(step === 3 || step === 4 || step === 5) && sarah && assessment && (
            <Card
              className={`overflow-hidden border-l-[6px] ${step === 5 ? "border-l-ok" : "border-l-risk"}`}
            >
              <div className="grid gap-8 p-8 lg:grid-cols-[1fr_1.2fr]">
                <div>
                  <div className="eyebrow">{step === 5 ? "Back on track" : "Flagged at risk"}</div>
                  <h2 className="font-display mt-1 text-5xl font-extrabold uppercase">Sarah Chen</h2>
                  {step !== 5 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {assessment.reasons.map((r) => (
                        <Badge key={r} tone="risk">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="mt-5">
                    <AttendanceStrip sessions={sarah.sessions} today={state.today} />
                  </div>
                  <div className="mt-6">
                    <div
                      className={`font-display text-6xl font-black leading-none ${
                        step === 5 ? "text-ok" : "text-risk"
                      }`}
                    >
                      {formatMoney(sarah.monthlyPrice)}
                    </div>
                    <div className={`eyebrow mt-1 ${step === 5 ? "!text-ok" : "!text-risk"}`}>
                      {step === 5 ? "per month saved" : "per month at risk"}
                    </div>
                  </div>
                </div>

                <div className="lg:border-l lg:border-line lg:pl-8">
                  {step === 3 && !checkin && (
                    <>
                      <div className="eyebrow">Step 4</div>
                      <p className="mt-2 text-lg text-ink-2">
                        Claude drafts a short, friendly check-in in Mike&apos;s voice that offers to
                        reschedule.
                      </p>
                      <div className="mt-5">
                        {busy === "checkin" ? (
                          <Loading label="Claude is writing..." />
                        ) : (
                          <PrimaryButton onClick={draftCheckIn}>Draft Check-in</PrimaryButton>
                        )}
                      </div>
                    </>
                  )}

                  {step === 3 && checkin && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="eyebrow">Text to Sarah</span>
                        <Badge tone="volt">Draft, not sent</Badge>
                      </div>
                      <textarea
                        rows={4}
                        value={checkin.text}
                        aria-label="Check-in text to Sarah"
                        onChange={(e) =>
                          setState((s) => ({
                            ...s,
                            checkins: { ...s.checkins, [DEMO_CLIENT_ID]: { ...checkin, text: e.target.value } },
                          }))
                        }
                        className="mt-2 w-full rounded-lg border border-line bg-paper px-4 py-3 text-lg leading-relaxed outline-none focus:border-ink focus:bg-white"
                      />
                      <div
                        className={`mt-1 text-sm ${words > MAX_CHECKIN_WORDS ? "font-semibold text-risk" : "text-ink-3"}`}
                      >
                        {words} / {MAX_CHECKIN_WORDS} words
                      </div>
                      {checkin.notice && <div className="mt-1 text-xs text-ink-3">{checkin.notice}</div>}
                      <div className="mt-4 flex flex-wrap gap-3">
                        <PrimaryButton
                          onClick={sendCheckIn}
                          disabled={words === 0 || words > MAX_CHECKIN_WORDS}
                        >
                          Approve and Send
                        </PrimaryButton>
                        <button
                          type="button"
                          onClick={draftCheckIn}
                          disabled={busy !== null}
                          className="rounded-xl border border-line bg-white px-6 py-4 text-lg font-semibold hover:border-ink"
                        >
                          {busy === "checkin" ? "Redrafting..." : "Redraft"}
                        </button>
                      </div>
                    </>
                  )}

                  {(step === 4 || step === 5) && checkin && (
                    <div className="space-y-3">
                      <div className="eyebrow">Messages</div>
                      <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-5 py-3 text-lg text-white">
                        {checkin.text}
                      </div>
                      {step === 4 ? (
                        <div className="flex w-fit gap-1.5 rounded-2xl rounded-bl-sm bg-paper px-5 py-4">
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className="h-2.5 w-2.5 animate-bounce rounded-full bg-ink-3"
                              style={{ animationDelay: `${i * 150}ms` }}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-paper px-5 py-3 text-lg">
                          {DEMO_REPLY}
                        </div>
                      )}
                      {step === 5 && (
                        <div className="pt-4">
                          <Badge tone="ok">Sarah rebooked</Badge>
                          <p className="mt-3 text-ink-2">
                            One flagged client, one approved text, {formatMoney(sarah.monthlyPrice)} a month
                            kept. Every step waited for Mike&apos;s approval.
                          </p>
                          <div className="mt-5 flex flex-wrap gap-3">
                            <PrimaryButton onClick={reset}>Run it again</PrimaryButton>
                            <Link
                              href="/client-health"
                              className="rounded-xl border border-line bg-white px-6 py-4 text-lg font-semibold hover:border-ink"
                            >
                              See Client Health
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}

          {step === 5 && <SampleTextCard />}
        </div>
      </div>
    </div>
  );
}
