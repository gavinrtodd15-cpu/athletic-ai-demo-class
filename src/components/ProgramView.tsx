"use client";

import { useState } from "react";
import { Badge, Card } from "@/components/ui";
import type { Client } from "@/lib/types";
import type { Exercise, Program, ProgramWeek } from "@/lib/program";

const cellInput =
  "w-full rounded-md border border-line bg-white px-2 py-1.5 text-[0.95rem] outline-none focus:border-ink";

function WeekTable({
  week,
  editing,
  onExerciseChange,
  onRemove,
}: {
  week: ProgramWeek;
  editing: boolean;
  onExerciseChange: (dayIdx: number, exIdx: number, patch: Partial<Exercise>) => void;
  onRemove: (dayIdx: number, exIdx: number) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left">
        <thead>
          <tr className="border-b border-line">
            <th className="eyebrow w-[22%] py-3 pl-6 pr-4 font-semibold">Day</th>
            <th className="eyebrow w-[28%] px-4 py-3 font-semibold">Exercise</th>
            <th className="eyebrow w-[8%] px-4 py-3 font-semibold">Sets</th>
            <th className="eyebrow w-[12%] px-4 py-3 font-semibold">Reps</th>
            <th className="eyebrow px-4 py-3 pr-6 font-semibold">Notes</th>
          </tr>
        </thead>
        <tbody>
          {week.days.map((day, di) =>
            day.exercises.map((ex, ei) => (
              <tr
                key={`${di}-${ei}`}
                className={`align-top ${ei === day.exercises.length - 1 ? "border-b border-line" : ""}`}
              >
                <td className="py-2.5 pl-6 pr-4">
                  {ei === 0 && <span className="font-semibold">{day.label}</span>}
                </td>
                {editing ? (
                  <>
                    <td className="px-4 py-1.5">
                      <input
                        className={cellInput}
                        value={ex.name}
                        aria-label="Exercise"
                        onChange={(e) => onExerciseChange(di, ei, { name: e.target.value })}
                      />
                    </td>
                    <td className="px-4 py-1.5">
                      <input
                        type="number"
                        min={1}
                        className={cellInput}
                        value={ex.sets}
                        aria-label="Sets"
                        onChange={(e) =>
                          onExerciseChange(di, ei, { sets: Math.max(1, Number(e.target.value) || 1) })
                        }
                      />
                    </td>
                    <td className="px-4 py-1.5">
                      <input
                        className={cellInput}
                        value={ex.reps}
                        aria-label="Reps"
                        onChange={(e) => onExerciseChange(di, ei, { reps: e.target.value })}
                      />
                    </td>
                    <td className="py-1.5 pl-4 pr-6">
                      <div className="flex gap-2">
                        <input
                          className={cellInput}
                          value={ex.notes}
                          aria-label="Notes"
                          onChange={(e) => onExerciseChange(di, ei, { notes: e.target.value })}
                        />
                        <button
                          type="button"
                          onClick={() => onRemove(di, ei)}
                          className="shrink-0 rounded-md border border-line px-2.5 text-sm text-ink-2 hover:border-risk hover:text-risk"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-2.5">{ex.name}</td>
                    <td className="px-4 py-2.5 font-semibold">{ex.sets}</td>
                    <td className="px-4 py-2.5 font-semibold">{ex.reps}</td>
                    <td className="py-2.5 pl-4 pr-6 text-sm text-ink-2">{ex.notes}</td>
                  </>
                )}
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

export function ProgramView({
  client,
  program,
  onChange,
}: {
  client: Client;
  program: Program;
  onChange: (next: Program) => void;
}) {
  const [weekIdx, setWeekIdx] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Program>(program);
  const [flagsReviewed, setFlagsReviewed] = useState(false);

  const shown = editing ? draft : program;
  const week = shown.weeks[Math.min(weekIdx, shown.weeks.length - 1)];
  const approved = program.status === "approved";
  const hasFlags = program.healthFlags.length > 0;
  const firstName = client.name.split(" ")[0];

  function patchExercise(dayIdx: number, exIdx: number, patch: Partial<Exercise>) {
    setDraft((d) => ({
      ...d,
      weeks: d.weeks.map((w, wi) =>
        wi !== weekIdx
          ? w
          : {
              ...w,
              days: w.days.map((day, di) =>
                di !== dayIdx
                  ? day
                  : {
                      ...day,
                      exercises: day.exercises.map((ex, ei) => (ei === exIdx ? { ...ex, ...patch } : ex)),
                    },
              ),
            },
      ),
    }));
  }

  function removeExercise(dayIdx: number, exIdx: number) {
    setDraft((d) => ({
      ...d,
      weeks: d.weeks.map((w, wi) =>
        wi !== weekIdx
          ? w
          : {
              ...w,
              days: w.days.map((day, di) =>
                di !== dayIdx ? day : { ...day, exercises: day.exercises.filter((_, ei) => ei !== exIdx) },
              ),
            },
      ),
    }));
  }

  function startEdit() {
    setDraft(program);
    setEditing(true);
  }

  function saveEdit() {
    // Any edit puts the program back into draft until it's approved again.
    onChange({ ...draft, status: "draft", approvedAt: null });
    setEditing(false);
  }

  function approve() {
    onChange({ ...program, status: "approved", approvedAt: new Date().toISOString() });
  }

  return (
    <Card className="overflow-hidden">
      <div
        className={`flex flex-wrap items-center justify-between gap-4 border-b px-6 py-5 ${
          approved ? "border-ok/30 bg-ok-soft" : "border-line bg-volt/25"
        }`}
      >
        <div>
          <div className="flex items-center gap-3">
            <h3 className="font-display text-3xl font-bold uppercase">4-Week Program</h3>
            {approved ? (
              <Badge tone="ok">Approved and sent to {firstName}</Badge>
            ) : (
              <Badge tone="volt">Draft, not sent</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-2">
            {approved && program.approvedAt
              ? `Approved ${new Date(program.approvedAt).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}. ${firstName} can see this program.`
              : `${firstName} won't see this until you approve it.`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {editing ? (
            <>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-line bg-white px-5 py-2.5 font-semibold hover:border-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white hover:bg-black"
              >
                Save edits
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={startEdit}
                className="rounded-lg border border-ink/20 bg-white px-5 py-2.5 font-semibold hover:border-ink"
              >
                Edit
              </button>
              {!approved && (
                <button
                  type="button"
                  onClick={approve}
                  disabled={hasFlags && !flagsReviewed}
                  className="rounded-lg bg-ink px-5 py-2.5 font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Approve
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {hasFlags && (
        <div className="border-b border-line bg-risk-soft px-6 py-4">
          <div className="font-semibold text-risk">Health items for you to review</div>
          <p className="mt-0.5 text-sm text-ink-2">
            Claude does not give medical or injury advice. These were flagged for your judgment.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.95rem]">
            {program.healthFlags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
          {!approved && (
            <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                className="h-4 w-4 accent-ink"
                checked={flagsReviewed}
                onChange={(e) => setFlagsReviewed(e.target.checked)}
              />
              I&apos;ve reviewed these before approving
            </label>
          )}
        </div>
      )}

      <div className="px-6 pt-5">
        <p className="max-w-3xl text-[0.95rem] text-ink-2">{program.summary}</p>
        {program.notice && <p className="mt-1 text-xs text-ink-3">{program.notice}</p>}
        <div className="mt-5 flex flex-wrap gap-2" role="tablist">
          {shown.weeks.map((w, i) => (
            <button
              key={w.week}
              type="button"
              role="tab"
              aria-selected={i === weekIdx}
              onClick={() => setWeekIdx(i)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                i === weekIdx ? "bg-ink text-white" : "bg-paper text-ink-2 hover:bg-line"
              }`}
            >
              Week {w.week}
            </button>
          ))}
        </div>
        {week && <p className="mt-4 text-sm font-semibold">{week.focus}</p>}
      </div>

      <div className="mt-3">
        {week && (
          <WeekTable
            week={week}
            editing={editing}
            onExerciseChange={patchExercise}
            onRemove={removeExercise}
          />
        )}
      </div>
    </Card>
  );
}
