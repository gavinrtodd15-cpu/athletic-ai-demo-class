"use client";

import { useCountUp } from "@/lib/motion";

/** Weekly goal ring. Fills from empty on first show, then animates each change. */
export function ProgressRing({
  done,
  goal,
  size = 120,
  celebrate = false,
}: {
  done: number;
  goal: number;
  size?: number;
  celebrate?: boolean;
}) {
  const stroke = Math.round(size * 0.1);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const animated = useCountUp(Math.min(done, goal), 1200);
  const pct = Math.min(1, animated / goal);
  const complete = done >= goal;
  const shown = Math.round(useCountUp(done, 1200));

  return (
    <div className="relative" style={{ width: size, height: size }}>
      {celebrate && (
        <span
          key={done}
          aria-hidden="true"
          className="ring-burst absolute inset-0 rounded-full border-4 border-volt"
        />
      )}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          className={complete ? "stroke-go" : "stroke-volt"}
        />
      </svg>
      <div
        className="absolute inset-0 flex flex-col items-center justify-center"
        role="img"
        aria-label={`${done} of ${goal} workouts this week`}
      >
        <div className="font-display text-3xl font-extrabold leading-none">
          {shown}
          <span className="text-ink-3">/{goal}</span>
        </div>
        <div className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-3">
          this week
        </div>
      </div>
    </div>
  );
}
