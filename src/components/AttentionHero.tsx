import type { Client } from "@/lib/types";
import { assessClient } from "@/lib/health";
import { MOCKUP_SRC } from "@/lib/brand-assets";
import { CountUpText } from "@/lib/motion";

export type ClientStatus = "new" | "on-track" | "check-in" | "missed";

/** One status per client, in the categories from the Canva mockup. */
export function clientStatus(client: Client, today: string): ClientStatus {
  if (client.sessions.length === 0) return "new";
  const a = assessClient(client, today);
  if (!a.atRisk) return "on-track";
  if (a.missedInARow >= 2) return "missed";
  return "check-in";
}

const STATUS: Record<ClientStatus, { label: string; dot: string; pill: string }> = {
  "on-track": { label: "On track", dot: "bg-go", pill: "bg-go text-white" },
  "check-in": { label: "Check-in needed", dot: "bg-amber", pill: "bg-amber text-ink" },
  missed: { label: "Missed session", dot: "bg-stop", pill: "bg-stop text-white" },
  new: { label: "New client", dot: "bg-volt", pill: "bg-volt text-ink" },
};

export function StatusPill({ status }: { status: ClientStatus }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[status].pill}`}
    >
      {STATUS[status].label}
    </span>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Navy summary card styled after the Canva phone mockup, with the mockup beside it. */
export function AttentionHero({
  clients,
  today,
  eyebrow,
}: {
  clients: Client[];
  today: string;
  eyebrow: string;
}) {
  const counts: Record<ClientStatus, number> = { "on-track": 0, "check-in": 0, missed: 0, new: 0 };
  clients.forEach((c) => counts[clientStatus(c, today)]++);
  const attention = counts["check-in"] + counts.missed;
  const order: ClientStatus[] = ["on-track", "check-in", "missed", "new"];

  return (
    <section className="relative mb-8 overflow-hidden rounded-2xl bg-ink text-white">
      <div className="relative grid items-center gap-8 p-6 md:p-8 lg:grid-cols-[1fr_auto] lg:py-6">
        <div>
          <div className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-white/55">
            {eyebrow}
          </div>
          <h2 className="font-display mt-2 text-4xl font-extrabold uppercase leading-none md:text-5xl">
            {greeting()}, Coach
          </h2>
          <div className="mt-6 rounded-xl border border-navy-line bg-navy-2 p-5">
            <div className="text-xl font-semibold">
              <span className="text-volt">
                <CountUpText text={String(attention)} />
              </span>{" "}
              {attention === 1 ? "needs" : "need"} attention today
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {order.map((s) => (
                <div key={s}>
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${STATUS[s].dot}`} />
                    <span className="font-display text-3xl font-extrabold leading-none">
                      <CountUpText text={String(counts[s])} />
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-white/65">{STATUS[s].label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-white/65">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-volt opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-volt" />
            </span>
            AI follow-ups running in the background
          </div>
        </div>
        <figure className="rise hidden lg:block" style={{ animationDelay: "150ms" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={MOCKUP_SRC}
            alt="Athletic AI phone app mockup"
            width={335}
            height={596}
            className="w-[230px] rounded-xl ring-1 ring-navy-line xl:w-[260px]"
          />
        </figure>
      </div>
    </section>
  );
}
