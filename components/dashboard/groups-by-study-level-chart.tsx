"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GroupsByStudyLevelRow } from "@/server/modules/dashboard/dashboard.types";

interface GroupsByStudyLevelChartProps {
  rows: GroupsByStudyLevelRow[];
}

export function GroupsByStudyLevelChart({ rows }: GroupsByStudyLevelChartProps) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Encara no hi ha grups.</p>;
  }

  const data = rows.map((row) => ({
    name: row.level ? `${row.studyName} · ${row.level}` : row.studyName,
    count: row.count,
  }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            interval={0}
            angle={-20}
            textAnchor="end"
            height={50}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" name="Grups" fill="var(--accent)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
