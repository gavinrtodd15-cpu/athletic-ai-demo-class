"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { Badge, Card, EmptyRoster, PageHeader } from "@/components/ui";
import { ProgramView } from "@/components/ProgramView";
import { formatShortDate } from "@/lib/dates";
import { fetchProgram } from "@/lib/api";
import { useReferenceCount } from "@/lib/reference-db";
import type { Client, Experience } from "@/lib/types";
import { programRequestFor, type Program, type ProgramRequest } from "@/lib/program";

const EXPERIENCE: Experience[] = ["Beginner", "Intermediate", "Advanced"];

function ProgramStatusBadge({ program }: { program?: Program }) {
  if (!program) return null;
  return program.status === "approved" ? (
    <Badge tone="ok">Approved</Badge>
  ) : (
    <Badge tone="volt">Draft</Badge>
  );
}

const fieldCls =
  "mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-[0.95rem] outline-none focus:border-ink focus:bg-white";

function ClientForm({
  client,
  onBuild,
  building,
}: {
  client: Client;
  onBuild: (req: ProgramRequest) => void;
  building: boolean;
}) {
  const [form, setForm] = useState<ProgramRequest>(() => programRequestFor(client));
  const set = <K extends keyof ProgramRequest>(k: K, v: ProgramRequest[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <form
      className="grid gap-5 p-6 lg:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        onBuild(form);
      }}
    >
      <label className="lg:col-span-2">
        <span className="eyebrow">Goal</span>
        <input
          className={fieldCls}
          value={form.goal}
          onChange={(e) => set("goal", e.target.value)}
          required
        />
      </label>
      <label>
        <span className="eyebrow">Experience</span>
        <select
          className={fieldCls}
          value={form.experience}
          onChange={(e) => set("experience", e.target.value)}
        >
          {EXPERIENCE.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-[110px_1fr] gap-3">
        <label>
          <span className="eyebrow">Per week</span>
          <input
            type="number"
            min={1}
            max={7}
            className={fieldCls}
            value={form.sessionsPerWeek}
            onChange={(e) =>
              set("sessionsPerWeek", Math.max(1, Math.min(7, Number(e.target.value) || 1)))
            }
          />
        </label>
        <label>
          <span className="eyebrow">Schedule</span>
          <input
            className={fieldCls}
            value={form.trainingDays}
            onChange={(e) => set("trainingDays", e.target.value)}
          />
        </label>
      </div>
      <label className="lg:col-span-2">
        <span className="eyebrow">Equipment</span>
        <input
          className={fieldCls}
          value={form.equipment}
          onChange={(e) => set("equipment", e.target.value)}
          required
        />
      </label>
      <label className="lg:col-span-2">
        <span className="eyebrow">Trainer notes (optional)</span>
        <textarea
          rows={2}
          className={fieldCls}
          placeholder="Anything Claude should know, such as preferences or exercises to avoid"
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
        />
      </label>
      <div className="flex items-center gap-4 lg:col-span-2">
        <button
          type="submit"
          disabled={building}
          className="rounded-lg bg-ink px-6 py-3 font-semibold text-white transition-colors hover:bg-black disabled:cursor-wait disabled:opacity-60"
        >
          {building ? "Building..." : "Build Program"}
        </button>
        <span className="text-sm text-ink-3">
          Claude drafts a 4-week plan. Nothing is sent until you approve it.
        </span>
      </div>
    </form>
  );
}

export default function ProgramBuilderPage() {
  const { state, setState, mode } = useStore();
  const refCount = useReferenceCount(mode === "coach");
  const [selectedId, setSelectedId] = useState(state.clients[0]?.id);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Opened from the Clients page with ?client=<id>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("client");
    if (id) setSelectedId(id);
  }, []);

  const client = state.clients.find((c) => c.id === selectedId) ?? state.clients[0];
  const program = client ? state.programs[client.id] : undefined;

  async function build(req: ProgramRequest) {
    if (!client) return;
    const clientId = client.id;
    setBuilding(true);
    setError(null);
    try {
      const draft = await fetchProgram(req, clientId);
      setState((s) => ({ ...s, programs: { ...s.programs, [clientId]: draft } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBuilding(false);
    }
  }

  function saveProgram(next: Program) {
    setState((s) => ({ ...s, programs: { ...s.programs, [next.clientId]: next } }));
  }

  if (!client) return <EmptyRoster title="Program Builder" />;

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader eyebrow="Claude builds it. You sign off. They grind." title="Program Builder" />

      {refCount !== null && (
        <div
          data-testid="reference-strip"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 border-l-4 border-volt bg-card px-5 py-3"
        >
          <span className="text-[0.95rem]">
            {refCount > 0
              ? `Built your way: Claude reads your ${refCount} saved program${refCount === 1 ? "" : "s"} before every draft.`
              : "Want drafts that sound like you? Upload programs you've already written."}
          </span>
          <a href="/my-programs" className="slant bg-ink py-1.5 text-sm font-bold uppercase text-white">
            {refCount > 0 ? "My Programs" : "Add my programs"}
          </a>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[300px_1fr]">
        <Card className="h-fit overflow-hidden">
          <div className="eyebrow border-b border-line px-5 py-3">Clients</div>
          <ul>
            {state.clients.map((c) => {
              const active = c.id === client.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={building}
                    onClick={() => {
                      setSelectedId(c.id);
                      setError(null);
                    }}
                    className={`flex w-full items-center justify-between gap-3 border-b border-line px-5 py-3 text-left last:border-0 disabled:cursor-not-allowed ${
                      active ? "bg-ink text-white" : "hover:bg-paper"
                    }`}
                  >
                    <span>
                      <span className="block font-semibold">{c.name}</span>
                      <span className={`block text-sm ${active ? "text-white/60" : "text-ink-3"}`}>
                        {c.experience}, {c.sessionsPerWeek}x / week
                      </span>
                    </span>
                    <span className="shrink-0">
                      <ProgramStatusBadge program={state.programs[c.id]} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="min-w-0 space-y-6">
          <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line px-6 py-4">
              <h2 className="font-display text-3xl font-bold uppercase">{client.name}</h2>
              <span className="text-sm text-ink-3">
                {client.sessions.length === 0 ? "New client" : `Client since ${formatShortDate(client.joinedDate)}`}
              </span>
            </div>
            <ClientForm key={client.id} client={client} onBuild={build} building={building} />
          </Card>

          {error && (
            <div className="rounded-xl border border-risk bg-risk-soft px-6 py-4 text-risk">
              <div className="font-semibold">Could not build the program</div>
              <div className="mt-1 text-sm">{error}</div>
            </div>
          )}

          {building ? (
            <Card className="p-8">
              <div className="eyebrow">Working</div>
              <div className="font-display mt-2 text-3xl font-bold uppercase">
                Drafting {client.name.split(" ")[0]}&apos;s program
              </div>
              <div className="mt-6 grid gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-10 animate-pulse rounded-lg bg-paper"
                    style={{ animationDelay: `${i * 120}ms` }}
                  />
                ))}
              </div>
            </Card>
          ) : (
            program && (
              <ProgramView key={program.createdAt} client={client} program={program} onChange={saveProgram} />
            )
          )}
        </div>
      </div>
    </div>
  );
}
