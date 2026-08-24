"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GroupAverageBar } from "@/server/modules/dashboard/dashboard.types";

interface GroupAverageBarChartProps {
  bars: GroupAverageBar[];
}

/** One bar per tutored group's average — used instead of a merged histogram when the user tutors more than one group. */
export function GroupAverageBarChart({ bars }: GroupAverageBarChartProps) {
  const data = bars.map((b) => ({ name: b.groupName, average: b.average ?? 0 }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
          <YAxis domain={[0, 10]} allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              fontSize: 12,
            }}
          />
          <Bar dataKey="average" name="Mitjana" fill="var(--accent)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
