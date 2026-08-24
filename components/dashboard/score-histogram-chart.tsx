"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ScoreHistogramBucket } from "@/server/modules/dashboard/dashboard.types";

interface ScoreHistogramChartProps {
  buckets: ScoreHistogramBucket[];
}

const BAND_LABEL: Record<string, string> = {
  "0-4": "0–4",
  "5-6": "5–6",
  "7-8": "7–8",
  "9-10": "9–10",
};

export function ScoreHistogramChart({ buckets }: ScoreHistogramChartProps) {
  const total = buckets.reduce((sum, b) => sum + b.count, 0);

  if (total === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Encara no hi ha cap alumne amb l&apos;avaluació completa.
      </p>
    );
  }

  const data = buckets.map((b) => ({ band: BAND_LABEL[b.band] ?? b.band, count: b.count }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="band" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" name="Alumnes" fill="var(--accent-strong)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
