import type { Client } from "@/lib/types";
import { assessClient } from "@/lib/health";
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
  "on-track": { label: "Locked in", dot: "bg-go", pill: "bg-go text-white" },
  "check-in": { label: "Gone quiet", dot: "bg-amber", pill: "bg-amber text-ink" },
  missed: { label: "Skipping sessions", dot: "bg-stop", pill: "bg-stop text-white" },
  new: { label: "New recruit", dot: "bg-volt", pill: "bg-volt text-white" },
};

export function StatusPill({ status }: { status: ClientStatus }) {
  return (
    <span
      className={`slant inline-flex items-center whitespace-nowrap py-0.5 text-xs font-bold uppercase tracking-wide ${STATUS[status].pill}`}
    >
      {STATUS[status].label}
    </span>
  );
}


/** Navy summary card at the top of the Dashboard. */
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
    <section className="relative mb-8 overflow-hidden bg-ink text-white">
      <div className="relative p-6 md:p-8 lg:py-6">
        <div>
          <div className="text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-white/55">
            {eyebrow}
          </div>
          <h2 className="font-display mt-2 text-4xl font-black uppercase leading-none md:text-6xl">
            <span className="skew-display">No days off, Coach</span>
          </h2>
          <div className="mt-6 rounded-xl border border-navy-line bg-navy-2 p-5">
            <div className="text-xl font-semibold">
              <span className="text-volt">
                <CountUpText text={String(attention)} />
              </span>{" "}
              {attention === 1 ? "client is slipping. Go get them." : "clients slipping. Go get them."}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {order.map((s) => (
                <div key={s}>
                  <div className="flex items-center gap-2">
                    <span className={`h-6 w-1.5 -skew-x-12 ${STATUS[s].dot}`} />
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
              <span className="absolute inline-flex h-full w-full animate-ping bg-volt opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 bg-volt" />
            </span>
            AI is chasing them down right now
          </div>
        </div>
      </div>
    </section>
  );
}
