"use client";

import { useStore } from "@/lib/store";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { AttendanceStrip } from "@/components/AttendanceStrip";
import {
  attendanceRate,
  completedCount,
  consecutiveMisses,
  lastSession,
  totalMonthlyRevenue,
} from "@/lib/stats";
import {
  formatDays,
  formatMoney,
  formatShortDate,
  fromISODate,
} from "@/lib/dates";
import type { Client } from "@/lib/types";

function StatusBadge({ client }: { client: Client }) {
  if (client.sessions.length === 0) return <Badge tone="volt">New client</Badge>;
  const misses = consecutiveMisses(client);
  if (misses >= 2) return <Badge tone="risk">Missed last {misses}</Badge>;
  return <Badge tone="ok">On track</Badge>;
}

export default function DashboardPage() {
  const { state } = useStore();
  const { clients, today } = state;

  const revenue = totalMonthlyRevenue(clients);
  const withHistory = clients.filter((c) => c.sessions.length > 0);
  const scheduled = withHistory.reduce((n, c) => n + c.sessions.length, 0);
  const completed = withHistory.reduce((n, c) => n + completedCount(c), 0);
  const avgAttendance = scheduled ? Math.round((completed / scheduled) * 100) : 0;
  const newClients = clients.filter((c) => c.sessions.length === 0).length;

  const todayLabel = fromISODate(today).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader eyebrow={todayLabel} title="Client Roster" />

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat
          label="Active clients"
          value={String(clients.length)}
          note={newClients ? `${newClients} joined this week` : undefined}
        />
        <Stat label="Monthly revenue" value={formatMoney(revenue)} note="Recurring" />
        <Stat
          label="Sessions, 4 weeks"
          value={String(completed)}
          note={`of ${scheduled} scheduled`}
        />
        <Stat
          label="Attendance"
          value={`${avgAttendance}%`}
          note="Across clients with history"
        />
      </section>

      <Card className="mt-8 overflow-hidden">
        <div className="flex items-baseline justify-between border-b border-line px-4 py-4">
          <h2 className="font-display text-2xl font-bold uppercase">Clients</h2>
          <div className="flex items-center gap-5 text-xs text-ink-2">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[3px] bg-ink" /> Attended
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[3px] border-2 border-risk bg-risk-soft" />{" "}
              Missed
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead>
              <tr className="border-b border-line">
                {["Client", "Goal", "Schedule", "Equipment", "Monthly", "Last 4 weeks"].map(
                  (h) => (
                    <th
                      key={h}
                      className="eyebrow px-4 py-3 font-semibold first:pl-6 last:pr-6"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => {
                const last = lastSession(c);
                const rate = attendanceRate(c);
                return (
                  <tr
                    key={c.id}
                    className="border-b border-line align-top last:border-0"
                  >
                    <td className="py-4 pl-6 pr-4">
                      <div className="whitespace-nowrap font-semibold">{c.name}</div>
                      <div className="whitespace-nowrap text-sm text-ink-3">{c.phone}</div>
                      <div className="mt-2">
                        <StatusBadge client={c} />
                      </div>
                    </td>
                    <td className="min-w-[200px] px-4 py-4">
                      <div className="text-[0.95rem]">{c.goal}</div>
                      <div className="mt-0.5 text-sm text-ink-3">{c.experience}</div>
                    </td>
                    <td className="px-4 py-4 text-[0.95rem]">
                      <div className="whitespace-nowrap">{c.sessionsPerWeek}x / week</div>
                      <div className="whitespace-nowrap text-sm text-ink-3">
                        {formatDays(c.trainingDays)}
                      </div>
                    </td>
                    <td className="min-w-[150px] px-4 py-4 text-sm text-ink-2">
                      {c.equipment.join(", ")}
                    </td>
                    <td className="px-4 py-4 font-semibold">
                      {formatMoney(c.monthlyPrice)}
                    </td>
                    <td className="min-w-[250px] py-4 pl-4 pr-6">
                      <AttendanceStrip sessions={c.sessions} today={today} />
                      {last && (
                        <div className="mt-1.5 whitespace-nowrap text-xs text-ink-3">
                          {rate !== null && `${Math.round(rate * 100)}% attended`}
                          {" · "}last {formatShortDate(last.date)}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
