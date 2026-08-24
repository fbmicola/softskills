import type { LoginMethodCounts } from "@/server/modules/dashboard/dashboard.types";
import { DonutChart } from "./donut-chart";

interface LoginMethodDonutProps {
  counts: LoginMethodCounts;
}

export function LoginMethodDonut({ counts }: LoginMethodDonutProps) {
  return (
    <DonutChart
      emptyMessage="Encara no hi ha usuaris."
      slices={[
        { name: "Local", value: counts.local, color: "var(--accent)" },
        { name: "Google", value: counts.google, color: "var(--accent-muted)" },
      ]}
    />
  );
}
