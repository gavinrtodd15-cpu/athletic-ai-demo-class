"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Badge, Card, EmptyRoster, PageHeader, Stat } from "@/components/ui";
import { AttendanceStrip } from "@/components/AttendanceStrip";
import { formatMoney, formatShortDate } from "@/lib/dates";
import { lastSession } from "@/lib/stats";
import { fetchCheckIn } from "@/lib/api";
import {
  MAX_CHECKIN_WORDS,
  assessAll,
  checkInRequestFor,
  wordCount,
  type CheckIn,
  type RiskAssessment,
  type SentMessage,
} from "@/lib/health";

function formatTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function replyLabel(days: number | null) {
  if (days === null) return "Never replied";
  if (days === 0) return "Replied today";
  if (days === 1) return "Replied yesterday";
  return `Replied ${days} days ago`;
}

function CheckInPanel({
  assessment,
  checkin,
  onSave,
  onSend,
}: {
  assessment: RiskAssessment;
  checkin?: CheckIn;
  onSave: (c: CheckIn) => void;
  onSend: (c: CheckIn) => void;
}) {
  const { client } = assessment;
  const firstName = client.name.split(" ")[0];
  const { mode } = useStore();
  const { coachName } = useAuth();
  const real = mode === "coach";
  const voice = real ? `your` : "Coach Mike's";
  const [copied, setCopied] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function draft() {
    setDrafting(true);
    setError(null);
    try {
      const { text, source, notice } = await fetchCheckIn({
        ...checkInRequestFor(assessment),
        ...(real ? { coachName } : {}),
      });
      onSave({
        clientId: client.id,
        text,
        source,
        notice,
        status: "draft",
        draftedAt: new Date().toISOString(),
        sentAt: null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDrafting(false);
    }
  }

  if (checkin?.status === "sent") {
    return (
      <div className="rounded-lg border border-ok/30 bg-ok-soft p-4">
        <div className="flex items-center justify-between gap-3">
          <Badge tone="ok">Check-in sent</Badge>
          <span className="text-xs text-ink-2">{checkin.sentAt && formatTime(checkin.sentAt)}</span>
        </div>
        <p className="mt-3 text-[0.95rem] leading-relaxed">&ldquo;{checkin.text}&rdquo;</p>
        {real && (
          <button type="button" onClick={draft} className="mt-3 text-sm underline">
            Draft a new check-in
          </button>
        )}
      </div>
    );
  }

  if (drafting) {
    return (
      <div className="rounded-lg border border-line bg-paper p-4">
        <div className="eyebrow">Claude is writing</div>
        <div className="mt-3 space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-line" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-line" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-line" />
        </div>
      </div>
    );
  }

  if (!checkin) {
    return (
      <div className="flex flex-col items-start gap-3">
        <button
          type="button"
          onClick={draft}
          className="rounded-lg bg-ink px-5 py-3 font-semibold text-white hover:bg-black"
        >
          Draft Check-in
        </button>
        <span className="text-sm text-ink-3">
          Claude writes a short text in {voice} voice. You review it before it goes out.
        </span>
        {error && <span className="text-sm font-semibold text-risk">{error}</span>}
      </div>
    );
  }

  const words = wordCount(checkin.text);
  const tooLong = words > MAX_CHECKIN_WORDS;
  const empty = words === 0;

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="eyebrow">Text to {firstName}</span>
        <Badge tone="volt">Draft, not sent</Badge>
      </div>
      <textarea
        rows={3}
        value={checkin.text}
        onChange={(e) => onSave({ ...checkin, text: e.target.value })}
        className="mt-2 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-[0.95rem] leading-relaxed outline-none focus:border-ink focus:bg-white"
        aria-label={`Check-in text to ${firstName}`}
      />
      <div className="mt-1 flex items-center justify-between text-xs">
        <span className={tooLong ? "font-semibold text-risk" : "text-ink-3"}>
          {words} / {MAX_CHECKIN_WORDS} words{tooLong && ", trim it before sending"}
        </span>
        <span className="text-ink-3">{client.phone ? `To ${client.phone}` : "No phone number saved"}</span>
      </div>
      {checkin.notice && <div className="mt-2 text-xs text-ink-3">{checkin.notice}</div>}
      {real && (
        <div className="mt-2 text-xs text-ink-3">
          Approve and text opens your phone&apos;s Messages app with this text ready to send.
        </div>
      )}
      {error && <div className="mt-2 text-sm font-semibold text-risk">{error}</div>}
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onSend(checkin)}
          disabled={tooLong || empty}
          className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          {real ? "Approve and text" : "Approve and Send"}
        </button>
        {real && (
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard?.writeText(checkin.text).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            }}
            className="rounded-lg border border-line bg-white px-5 py-2.5 font-semibold hover:border-ink"
          >
            {copied ? "Copied" : "Copy text"}
          </button>
        )}
        <button
          type="button"
          onClick={draft}
          className="rounded-lg border border-line bg-white px-5 py-2.5 font-semibold hover:border-ink"
        >
          Redraft
        </button>
      </div>
    </div>
  );
}

function AtRiskCard({
  assessment,
  today,
  checkin,
  onSave,
  onSend,
}: {
  assessment: RiskAssessment;
  today: string;
  checkin?: CheckIn;
  onSave: (c: CheckIn) => void;
  onSend: (c: CheckIn) => void;
}) {
  const { client, reasons, daysSinceReply } = assessment;
  const last = lastSession(client);
  const sent = checkin?.status === "sent";
  return (
    <Card className={`overflow-hidden border-l-[6px] ${sent ? "border-l-ok" : "border-l-risk"}`}>
      <div className="grid gap-6 p-6 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="font-display text-3xl font-bold uppercase leading-none">{client.name}</h3>
              <div className="mt-1 text-sm text-ink-3">{client.goal}</div>
            </div>
            <div className="text-right">
              <div className="font-display text-4xl font-extrabold leading-none text-risk">
                {formatMoney(client.monthlyPrice)}
              </div>
              <div className="eyebrow mt-1 !text-risk">per month at risk</div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {reasons.map((r) => (
              <Badge key={r} tone="risk">
                {r}
              </Badge>
            ))}
          </div>
          <div className="mt-5">
            <AttendanceStrip sessions={client.sessions} today={today} />
          </div>
          <div className="mt-2 text-sm text-ink-2">
            {last ? `Last scheduled ${formatShortDate(last.date)}` : "No sessions yet"} ·{" "}
            {replyLabel(daysSinceReply)}
          </div>
        </div>
        <div className="lg:border-l lg:border-line lg:pl-6">
          <CheckInPanel assessment={assessment} checkin={checkin} onSave={onSave} onSend={onSend} />
        </div>
      </div>
    </Card>
  );
}

export default function ClientHealthPage() {
  const { state, setState, mode } = useStore();
  if (state.clients.length === 0) return <EmptyRoster title="Client Health" />;
  const assessments = assessAll(state.clients, state.today);
  const atRisk = assessments.filter((a) => a.atRisk);
  const healthy = assessments.filter((a) => !a.atRisk);
  const revenueAtRisk = atRisk.reduce((n, a) => n + a.client.monthlyPrice, 0);
  const sentCount = atRisk.filter((a) => state.checkins[a.client.id]?.status === "sent").length;

  function saveCheckIn(c: CheckIn) {
    setState((s) => ({ ...s, checkins: { ...s.checkins, [c.clientId]: c } }));
  }

  function sendCheckIn(c: CheckIn) {
    const client = state.clients.find((x) => x.id === c.clientId);
    if (!client) return;
    const sentAt = new Date().toISOString();
    const entry: SentMessage = {
      id: `${c.clientId}-${sentAt}`,
      clientId: c.clientId,
      clientName: client.name,
      phone: client.phone,
      text: c.text.trim(),
      sentAt,
      kind: "check-in",
    };
    setState((s) =>
      s.checkins[c.clientId]?.status === "sent"
        ? s
        : {
            ...s,
            checkins: { ...s.checkins, [c.clientId]: { ...c, text: entry.text, status: "sent", sentAt } },
            messageLog: [entry, ...s.messageLog],
          },
    );
    // Real coaches text from their own phone: open Messages with the text filled in.
    if (mode === "coach" && client.phone) {
      const to = client.phone.replace(/[^\d+]/g, "");
      window.location.href = `sms:${to}?&body=${encodeURIComponent(entry.text)}`;
    }
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader eyebrow="Nobody quits on your watch" title="Client Health" />

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat
          label="At-risk clients"
          value={String(atRisk.length)}
          note="2+ missed in a row, or no reply in 7 days"
          tone={atRisk.length ? "risk" : "default"}
        />
        <Stat
          label="Revenue at risk"
          value={formatMoney(revenueAtRisk)}
          note="Per month"
          tone={atRisk.length ? "risk" : "default"}
        />
        <Stat
          label="Check-ins sent"
          value={`${sentCount} / ${atRisk.length}`}
          note="Approved by you"
        />
        <Stat label="Healthy clients" value={String(healthy.length)} note="Attending and replying" />
      </section>

      <section className="mt-10">
        <h2 className="font-display mb-4 text-3xl font-bold uppercase text-risk">
          Slipping {atRisk.length > 0 && `(${atRisk.length})`}
        </h2>
        {atRisk.length === 0 ? (
          <Card className="p-6 text-ink-2">Nobody is slipping. Keep it that way.</Card>
        ) : (
          <div className="space-y-4">
            {atRisk.map((a) => (
              <AtRiskCard
                key={a.client.id}
                assessment={a}
                today={state.today}
                checkin={state.checkins[a.client.id]}
                onSave={saveCheckIn}
                onSend={sendCheckIn}
              />
            ))}
          </div>
        )}
      </section>

      <div className="mt-10 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="font-display mb-4 text-3xl font-bold uppercase">Locked in</h2>
          <Card className="overflow-hidden">
            <ul>
              {healthy.map((a) => (
                <li
                  key={a.client.id}
                  className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-4 last:border-0"
                >
                  <div>
                    <div className="flex items-center gap-2 font-semibold">
                      {a.client.name}
                      {a.rebooked && <Badge tone="ok">Rebooked</Badge>}
                    </div>
                    <div className="text-sm text-ink-3">{replyLabel(a.daysSinceReply)}</div>
                  </div>
                  <AttendanceStrip sessions={a.client.sessions} today={state.today} />
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section>
          <h2 className="font-display mb-4 text-3xl font-bold uppercase">Sent log</h2>
          <Card className="overflow-hidden">
            {state.messageLog.length === 0 ? (
              <div className="px-6 py-5 text-sm text-ink-3">
                Nothing sent yet. Approved check-ins show up here.
              </div>
            ) : (
              <ul>
                {state.messageLog.map((m) => (
                  <li key={m.id} className="border-b border-line px-6 py-4 last:border-0">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold">To {m.clientName}</span>
                      <span className="text-ink-3">{formatTime(m.sentAt)}</span>
                    </div>
                    <p className="mt-1 text-[0.95rem] text-ink-2">{m.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
