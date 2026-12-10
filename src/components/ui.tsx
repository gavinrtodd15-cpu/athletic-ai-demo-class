import type { ReactNode } from "react";
import { CountUpText } from "@/lib/motion";

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="font-display text-5xl font-black uppercase leading-none lg:text-6xl">
          <span className="skew-display">{title}</span>
        </h1>
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </header>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-line bg-card ${className}`}>
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "risk" | "volt";
}) {
  const toneCls =
    tone === "risk"
      ? "bg-risk text-white border-risk"
      : tone === "volt"
        ? "bg-volt text-white border-volt"
        : "bg-card text-ink border-line";
  const labelCls = tone === "risk" ? "text-white/75" : "text-ink-3";
  return (
    <div className={`rise rounded-xl border px-6 py-5 ${toneCls}`}>
      <div
        className={`text-[0.72rem] font-semibold uppercase tracking-[0.14em] ${labelCls}`}
      >
        {label}
      </div>
      <div className="font-display mt-2 text-5xl font-extrabold leading-none">
        <CountUpText text={value} />
      </div>
      {note && (
        <div className={`mt-2 text-sm ${tone === "default" ? "text-ink-2" : ""}`}>
          {note}
        </div>
      )}
    </div>
  );
}

type BadgeTone = "neutral" | "ok" | "risk" | "volt";

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: BadgeTone;
}) {
  const cls: Record<BadgeTone, string> = {
    neutral: "bg-paper text-ink-2 border-line",
    ok: "bg-ok-soft text-ok border-transparent",
    risk: "bg-risk-soft text-risk border-transparent",
    volt: "bg-volt text-white border-transparent",
  };
  return (
    <span
      className={`slant inline-flex items-center whitespace-nowrap border py-0.5 text-xs font-bold uppercase tracking-wide ${cls[tone]}`}
    >
      {children}
    </span>
  );
}

/** Shown on a page that needs clients when the coach hasn't added any yet. */
export function EmptyRoster({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader eyebrow="Day one" title={title} />
      <div className="rounded-xl border border-line bg-card p-10 text-center">
        <div className="font-display text-3xl font-black uppercase">No clients yet, Coach</div>
        <p className="mt-2 text-ink-2">Add your first athlete and this page comes alive.</p>
        <a
          href="/clients"
          className="slant-lg mt-6 inline-block bg-volt px-8 py-3 font-display text-xl font-black uppercase text-white"
        >
          Add a client
        </a>
      </div>
    </div>
  );
}
