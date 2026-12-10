"use client";

import { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Badge, Card, PageHeader } from "@/components/ui";
import { StatusPill, clientStatus } from "@/components/AttentionHero";
import type { Client } from "@/lib/types";
import {
  EXPERIENCE,
  addClient,
  emptyForm,
  formFor,
  formProblem,
  markReplied,
  recentDays,
  removeClient,
  toggleWorkout,
  updateClient,
  type ClientForm,
} from "@/lib/clients";
import { formatDays, formatMoney, formatShortDate, fromISODate } from "@/lib/dates";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const input = "mt-1 w-full border border-line bg-white px-3 py-2 text-[0.95rem] outline-none focus:border-volt";

function newId(): string {
  return crypto.randomUUID();
}

function ClientEditor({
  initial,
  onSave,
  onCancel,
  saveLabel,
}: {
  initial: ClientForm;
  onSave: (f: ClientForm) => void;
  onCancel: () => void;
  saveLabel: string;
}) {
  const [f, setF] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const set = <K extends keyof ClientForm>(k: K, v: ClientForm[K]) => setF((p) => ({ ...p, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = formProblem(f);
    setProblem(p);
    if (!p) onSave(f);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 p-6 md:grid-cols-2">
      <label className="block">
        <span className="eyebrow">Name</span>
        <input className={input} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Jordan Smith" autoFocus />
      </label>
      <label className="block">
        <span className="eyebrow">Phone</span>
        <input className={input} value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="(555) 123-4567" type="tel" />
      </label>
      <label className="block md:col-span-2">
        <span className="eyebrow">Goal</span>
        <input className={input} value={f.goal} onChange={(e) => set("goal", e.target.value)} placeholder="Drop 15 lb and deadlift 300" />
      </label>
      <label className="block">
        <span className="eyebrow">Experience</span>
        <select className={input} value={f.experience} onChange={(e) => set("experience", e.target.value as ClientForm["experience"])}>
          {EXPERIENCE.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="eyebrow">Monthly price ($)</span>
        <input className={input} value={f.monthlyPrice} onChange={(e) => set("monthlyPrice", e.target.value)} inputMode="decimal" placeholder="300" />
      </label>
      <label className="block md:col-span-2">
        <span className="eyebrow">Equipment (comma separated)</span>
        <input className={input} value={f.equipment} onChange={(e) => set("equipment", e.target.value)} placeholder="Dumbbells, Bench, Pull-up bar" />
      </label>
      <div className="md:col-span-2">
        <span className="eyebrow">Training days</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {DAYS.map((d, i) => {
            const on = f.trainingDays.includes(i);
            return (
              <button
                type="button"
                key={d}
                onClick={() =>
                  set("trainingDays", on ? f.trainingDays.filter((x) => x !== i) : [...f.trainingDays, i])
                }
                className={`slant py-1.5 text-sm font-bold uppercase ${on ? "bg-ink text-white" : "bg-paper text-ink-3"}`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>
      {problem && <p className="text-sm font-semibold text-risk md:col-span-2">{problem}</p>}
      <div className="flex gap-3 md:col-span-2">
        <button type="submit" className="slant-lg bg-volt px-8 py-2.5 font-display text-lg font-black uppercase text-white">
          {saveLabel}
        </button>
        <button type="button" onClick={onCancel} className="px-4 text-sm text-ink-2 underline">
          Cancel
        </button>
      </div>
    </form>
  );
}

function AttendanceEditor({ client }: { client: Client }) {
  const { state, setState } = useStore();
  const days = recentDays(state.today, 14);
  const byDate = new Map(client.sessions.map((s) => [s.date, s.status]));
  return (
    <div>
      <div className="eyebrow mb-2">Last 2 weeks. Tap a day to log or undo a workout.</div>
      <div className="flex flex-wrap gap-1.5">
        {days.map((d) => {
          const date = fromISODate(d);
          const status = byDate.get(d);
          const scheduled = client.trainingDays.includes(date.getDay());
          const cls =
            status === "completed"
              ? "bg-ink text-white border-ink"
              : status === "missed"
                ? "bg-risk-soft text-risk border-risk"
                : scheduled
                  ? "bg-white text-ink-2 border-line"
                  : "bg-paper text-ink-3 border-transparent";
          return (
            <button
              key={d}
              title={`${formatShortDate(d)}${status ? `: ${status}` : scheduled ? ": scheduled" : ""}`}
              onClick={() => setState((s) => toggleWorkout(s, client.id, d))}
              className={`w-11 border-2 py-1 text-center text-[0.7rem] leading-tight ${cls}`}
            >
              <div className="font-bold uppercase">{DAYS[date.getDay()].slice(0, 2)}</div>
              <div>{date.getDate()}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ClientRow({ client }: { client: Client }) {
  const { state, setState } = useStore();
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const repliedToday = client.lastReplyDate === state.today;

  if (editing) {
    return (
      <Card>
        <div className="border-b border-line px-6 py-3 font-display text-xl font-bold uppercase">Edit {client.name}</div>
        <ClientEditor
          initial={formFor(client)}
          saveLabel="Save"
          onCancel={() => setEditing(false)}
          onSave={(f) => {
            setState((s) => updateClient(s, client.id, f));
            setEditing(false);
          }}
        />
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-2xl font-bold uppercase">{client.name}</h3>
            <StatusPill status={clientStatus(client, state.today)} />
            {state.programs[client.id]?.status === "approved" && <Badge tone="ok">Program live</Badge>}
          </div>
          <div className="mt-1 text-sm text-ink-2">
            {client.goal || "No goal yet"} · {client.experience} · {formatDays(client.trainingDays)} ·{" "}
            {formatMoney(client.monthlyPrice)}/mo
          </div>
          {client.phone && <div className="text-sm text-ink-3">{client.phone}</div>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            onClick={() => setState((s) => markReplied(s, client.id))}
            disabled={repliedToday}
            className="slant bg-paper py-1.5 font-bold uppercase text-ink disabled:opacity-50"
          >
            {repliedToday ? "Replied today" : "They replied"}
          </button>
          <Link href={`/program-builder?client=${client.id}`} className="slant bg-ink py-1.5 font-bold uppercase text-white">
            Program
          </Link>
          <button onClick={() => setEditing(true)} className="px-2 py-1.5 underline">
            Edit
          </button>
          {confirmRemove ? (
            <span className="flex items-center gap-2">
              <button
                onClick={() => setState((s) => removeClient(s, client.id))}
                className="bg-risk px-3 py-1.5 font-bold uppercase text-white"
              >
                Remove for good
              </button>
              <button onClick={() => setConfirmRemove(false)} className="underline">
                Keep
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirmRemove(true)} className="px-2 py-1.5 text-risk underline">
              Remove
            </button>
          )}
        </div>
      </div>
      <div className="mt-5">
        <AttendanceEditor client={client} />
      </div>
    </Card>
  );
}

export default function ClientsPage() {
  const { state, setState } = useStore();
  const [adding, setAdding] = useState(false);
  const clients = [...state.clients].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader eyebrow="Your athletes" title="Clients">
        {!adding && (
          <button onClick={() => setAdding(true)} className="slant-lg bg-volt px-6 py-2.5 font-display text-lg font-black uppercase text-white">
            Add client
          </button>
        )}
      </PageHeader>

      {adding && (
        <Card className="mb-6">
          <div className="border-b border-line px-6 py-3 font-display text-xl font-bold uppercase">New client</div>
          <ClientEditor
            initial={emptyForm()}
            saveLabel="Add to roster"
            onCancel={() => setAdding(false)}
            onSave={(f) => {
              setState((s) => addClient(s, f, newId()));
              setAdding(false);
            }}
          />
        </Card>
      )}

      {clients.length === 0 && !adding ? (
        <Card className="p-10 text-center">
          <div className="font-display text-3xl font-black uppercase">Empty roster</div>
          <p className="mt-2 text-ink-2">Add your first client to start tracking workouts and building programs.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {clients.map((c) => (
            <ClientRow key={c.id} client={c} />
          ))}
        </div>
      )}
    </div>
  );
}
