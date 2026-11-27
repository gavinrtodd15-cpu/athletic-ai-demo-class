import type { Session } from "@/lib/types";
import { daysBetween, formatShortDate, fromISODate } from "@/lib/dates";
import { HISTORY_DAYS } from "@/lib/data";

/** Four weekly groups of session marks: solid = attended, red outline = missed. */
export function AttendanceStrip({
  sessions,
  today,
}: {
  sessions: Session[];
  today: string;
}) {
  if (sessions.length === 0) {
    return <span className="text-sm text-ink-3">No sessions yet</span>;
  }
  const todayDate = fromISODate(today);
  const weeks: Session[][] = [[], [], [], []];
  sessions.forEach((s) => {
    const back = daysBetween(s.date, todayDate); // days ago
    if (back < 1 || back > HISTORY_DAYS) return;
    const week = 3 - Math.floor((back - 1) / 7);
    weeks[week].push(s);
  });

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1" aria-label="Last 4 weeks of sessions">
      {weeks.map((week, i) => (
        <div key={i} className="flex gap-[3px]">
          {week.map((s) => (
            <span
              key={s.date}
              title={`${formatShortDate(s.date)}: ${s.status}`}
              className={`block h-3.5 w-3.5 rounded-[3px] ${
                s.status === "completed"
                  ? "bg-ink"
                  : "border-2 border-risk bg-risk-soft"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
