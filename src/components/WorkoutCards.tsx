"use client";

import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { loggedToday, logWorkout, weekProgress } from "@/lib/workouts";
import { fireConfetti } from "@/lib/motion";
import type { Client } from "@/lib/types";
import { ProgressRing } from "./ProgressRing";

const RUN_MS = 1500;

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
      <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WorkoutCard({ client, index }: { client: Client; index: number }) {
  const { state, setState } = useStore();
  const [running, setRunning] = useState(false);
  const [justHit, setJustHit] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const { done, goal } = weekProgress(client, state.today);
  const logged = loggedToday(client, state.today);
  const complete = done >= goal;

  function start() {
    if (running || logged) return;
    // Measure now: the button is swapped out while the workout runs.
    const box = button.current?.getBoundingClientRect();
    setRunning(true);
    window.setTimeout(() => {
      setRunning(false);
      setState((s) => logWorkout(s, client.id));
      if (done + 1 >= goal) {
        setJustHit(true);
        // Fire as the ring finishes filling.
        window.setTimeout(() => {
          if (box) fireConfetti(box.left + box.width / 2, box.top);
        }, 450);
      }
    }, RUN_MS);
  }

  const first = client.name.split(" ")[0];
  return (
    <div
      className={`rise relative flex flex-col items-center rounded-xl border bg-card p-5 text-center transition-shadow ${
        justHit ? "border-go shadow-[0_0_0_3px_rgb(53_163_67/0.25)]" : "border-line"
      }`}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="w-full truncate font-semibold">{client.name}</div>
      <div className="w-full truncate text-xs text-ink-3">{client.goal}</div>
      <div className="my-4">
        <ProgressRing done={done} goal={goal} celebrate={justHit} />
      </div>
      <div className="mb-3 h-6">
        {complete ? (
          <span key={String(justHit)} className="pop slant inline-flex bg-go py-0.5 text-xs font-bold uppercase tracking-wide text-white">
            {done > goal ? "Beyond the goal" : "Goal crushed"}
          </span>
        ) : (
          <span className="text-xs text-ink-3">
            {goal - done} more. No excuses.
          </span>
        )}
      </div>
      {logged ? (
        <div className="pop slant-lg flex w-full items-center justify-center gap-2 bg-ok-soft px-4 py-3 font-bold uppercase tracking-wide text-ok">
          <CheckIcon /> Work done
        </div>
      ) : running ? (
        <div className="slant-lg relative w-full overflow-hidden bg-ink px-4 py-3 font-semibold text-white" aria-live="polite">
          <span
            aria-hidden="true"
            className="fill-bar absolute inset-0 bg-volt/30"
            style={{ ["--fill-ms" as string]: `${RUN_MS}ms` }}
          />
          <span className="relative">{first} is putting in work...</span>
        </div>
      ) : (
        <button
          ref={button}
          type="button"
          onClick={start}
          className="press glow slant-lg font-display w-full bg-volt px-4 py-3 text-2xl font-black uppercase tracking-wide text-white"
          aria-label={`Start workout with ${client.name}`}
        >
          Let&apos;s go
        </button>
      )}
    </div>
  );
}

/** One-tap workout start per client, with a ring toward their weekly goal. */
export function WorkoutCards() {
  const { state } = useStore();
  return (
    <section className="mb-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="eyebrow mb-1">One tap. No excuses.</div>
          <h2 className="font-display text-4xl font-black uppercase leading-none">
            <span className="skew-display">Go time</span>
          </h2>
        </div>
        <div className="text-sm text-ink-3">Rings track the last 7 days. Fill them.</div>
      </div>
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
        {state.clients.map((c, i) => (
          <WorkoutCard key={c.id} client={c} index={i} />
        ))}
      </div>
    </section>
  );
}
