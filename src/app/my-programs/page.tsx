"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { Badge, Card, PageHeader } from "@/components/ui";
import { formatShortDate } from "@/lib/dates";
import { REFERENCE_BUDGET_CHARS, pickReferences, type ReferenceProgram } from "@/lib/references";
import {
  deleteReference,
  fileToReference,
  listReferences,
  saveReference,
  updateReference,
} from "@/lib/reference-db";

const input = "mt-1 w-full border border-line bg-white px-3 py-2 text-[0.95rem] outline-none focus:border-volt";

interface UploadStatus {
  name: string;
  state: "working" | "done" | "error";
  message?: string;
}

function NeedsAccount() {
  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader eyebrow="Your playbook" title="My Programs" />
      <Card className="p-10 text-center">
        <div className="font-display text-3xl font-black uppercase">Bring your own playbook</div>
        <p className="mx-auto mt-2 max-w-xl text-ink-2">
          Coaches with an account upload the programs they&apos;ve already written. Claude studies them and
          builds every new program in that coach&apos;s style.
        </p>
      </Card>
    </div>
  );
}

function Uploader({ onAdded }: { onAdded: (r: ReferenceProgram) => void }) {
  const [uploads, setUploads] = useState<UploadStatus[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files);
    setUploads(list.map((f) => ({ name: f.name, state: "working" })));
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      const mark = (u: Partial<UploadStatus>) =>
        setUploads((prev) => prev.map((p, j) => (j === i ? { ...p, ...u } : p)));
      try {
        const ref = await fileToReference(file);
        const saved = await saveReference({ title: ref.title, content: ref.content, source_filename: file.name });
        onAdded(saved);
        mark({ state: "done", message: ref.truncated ? "Saved (it was long, so only the first part is kept)" : "Saved" });
      } catch (e) {
        mark({ state: "error", message: e instanceof Error ? e.message : String(e) });
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="p-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed p-8 text-center transition-colors ${dragging ? "border-volt bg-volt/5" : "border-line bg-paper"}`}
      >
        <div className="font-display text-2xl font-black uppercase">Drop your programs here</div>
        <p className="mt-1 text-sm text-ink-2">PDF, Word (.docx) or text files. Pick as many as you like.</p>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="slant-lg mt-5 bg-volt px-8 py-2.5 font-display text-lg font-black uppercase text-white"
        >
          Choose files
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt,.md,.csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          className="hidden"
          data-testid="program-files"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>
      {uploads.length > 0 && (
        <ul className="mt-4 space-y-2">
          {uploads.map((u, i) => (
            <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 border border-line bg-white px-4 py-2 text-sm">
              <span className="font-semibold">{u.name}</span>
              <span className={u.state === "error" ? "text-risk" : u.state === "done" ? "text-ok" : "text-ink-3"}>
                {u.state === "working" ? "Reading..." : u.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PasteForm({ onAdded }: { onAdded: (r: ReferenceProgram) => void }) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setProblem("Give it a name, like \"12-week strength block\".");
    if (content.trim().length < 20) return setProblem("Paste the program in first.");
    setSaving(true);
    setProblem(null);
    try {
      onAdded(await saveReference({ title, notes, content }));
      setTitle("");
      setNotes("");
      setContent("");
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 border-t border-line p-6 md:grid-cols-2">
      <div className="eyebrow md:col-span-2">Or paste one in</div>
      <label className="block">
        <span className="eyebrow">Name</span>
        <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Off-season strength block" />
      </label>
      <label className="block">
        <span className="eyebrow">Who it was for (optional)</span>
        <input className={input} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Intermediate lifter, 4 days a week" />
      </label>
      <label className="block md:col-span-2">
        <span className="eyebrow">Program</span>
        <textarea
          rows={8}
          className={`${input} font-mono text-sm`}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={"Week 1, Day 1\nBack squat 4x6 @ RPE 7\nRDL 3x8\n..."}
        />
      </label>
      {problem && <div className="text-sm text-risk md:col-span-2">{problem}</div>}
      <div className="md:col-span-2">
        <button
          type="submit"
          disabled={saving}
          className="slant-lg bg-ink px-8 py-2.5 font-display text-lg font-black uppercase text-white disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save program"}
        </button>
      </div>
    </form>
  );
}

function ReferenceRow({
  item,
  used,
  onChange,
  onDelete,
}: {
  item: ReferenceProgram;
  used: boolean;
  onChange: (r: ReferenceProgram) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [notes, setNotes] = useState(item.notes);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    try {
      await updateReference(item.id, { title, notes });
      onChange({ ...item, title: title.trim() || item.title, notes: notes.trim() });
      setEditing(false);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function remove() {
    try {
      await deleteReference(item.id);
      onDelete(item.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <li className="border-b border-line last:border-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="min-w-0">
          {editing ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Name" />
              <input className={input} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Who it was for" placeholder="Who it was for" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{item.title}</span>
                {!used && <Badge>Not read (library is full)</Badge>}
              </div>
              <div className="text-sm text-ink-3">
                {[item.notes, item.source_filename, `Added ${formatShortDate(item.created_at.slice(0, 10))}`]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          {editing ? (
            <>
              <button type="button" onClick={save} className="slant bg-volt py-1.5 font-bold uppercase text-white">Save</button>
              <button type="button" onClick={() => setEditing(false)} className="text-ink-2 underline">Cancel</button>
            </>
          ) : confirming ? (
            <>
              <span className="text-ink-2">Delete this program?</span>
              <button type="button" onClick={remove} className="slant bg-risk py-1.5 font-bold uppercase text-white">Delete</button>
              <button type="button" onClick={() => setConfirming(false)} className="text-ink-2 underline">Keep</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setOpen((o) => !o)} className="slant bg-paper py-1.5 font-bold uppercase text-ink">
                {open ? "Hide" : "View"}
              </button>
              <button type="button" onClick={() => setEditing(true)} className="text-ink-2 underline">Rename</button>
              <button type="button" onClick={() => setConfirming(true)} className="text-risk underline">Delete</button>
            </>
          )}
        </div>
      </div>
      {error && <div className="px-6 pb-3 text-sm text-risk">{error}</div>}
      {open && (
        <pre className="mx-6 mb-4 max-h-96 overflow-auto whitespace-pre-wrap border border-line bg-paper p-4 text-sm">
          {item.content}
        </pre>
      )}
    </li>
  );
}

export default function MyProgramsPage() {
  const { user } = useAuth();
  const { mode } = useStore();
  const [items, setItems] = useState<ReferenceProgram[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError(null);
    listReferences()
      .then(setItems)
      .catch((e) => setLoadError(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    if (user && mode === "coach") load();
  }, [user, mode, load]);

  if (!user || mode !== "coach") return <NeedsAccount />;

  const usedIds = new Set(pickReferences(items ?? []).map((r) => (r as ReferenceProgram).id));
  const add = (r: ReferenceProgram) => setItems((prev) => [r, ...(prev ?? [])]);

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader eyebrow="Your playbook. Your style." title="My Programs" />

      <Card className="mb-6 p-6">
        <div className="font-display text-2xl font-black uppercase">Teach Claude how you coach</div>
        <p className="mt-2 max-w-3xl text-ink-2">
          Upload programs you&apos;ve already written. Every time you hit Build Program, Claude reads them first and
          drafts the new plan your way: your go-to exercises, your set and rep schemes, how you progress week to week.
          Your programs stay private to your account.
        </p>
        <p className="mt-2 text-sm text-ink-3">
          Three to ten programs is the sweet spot. If your library gets very large, Claude reads your newest ones first
          (about {Math.round(REFERENCE_BUDGET_CHARS / 1000)},000 characters).
        </p>
      </Card>

      <Card className="mb-6 overflow-hidden">
        <Uploader onAdded={add} />
        <PasteForm onAdded={add} />
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-6 py-3">
          <span className="eyebrow">Your library</span>
          {items && items.length > 0 && (
            <Link href="/program-builder" className="text-sm font-semibold text-volt underline">
              Build a program with these
            </Link>
          )}
        </div>
        {loadError ? (
          <div className="px-6 py-6 text-risk">
            Couldn&apos;t load your programs: {loadError}{" "}
            <button type="button" onClick={load} className="underline">Try again</button>
          </div>
        ) : items === null ? (
          <div className="px-6 py-6 text-ink-3">Loading...</div>
        ) : items.length === 0 ? (
          <div className="px-6 py-8 text-center text-ink-2">
            No programs yet. Upload one above and your next draft will start sounding like you.
          </div>
        ) : (
          <ul>
            {items.map((item) => (
              <ReferenceRow
                key={item.id}
                item={item}
                used={usedIds.has(item.id)}
                onChange={(r) => setItems((prev) => (prev ?? []).map((p) => (p.id === r.id ? r : p)))}
                onDelete={(id) => setItems((prev) => (prev ?? []).filter((p) => p.id !== id))}
              />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
