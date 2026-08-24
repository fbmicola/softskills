import type { FeedbackOutcomeCounts } from "@/server/modules/dashboard/dashboard.types";
import { DonutChart } from "./donut-chart";

interface FeedbackOutcomeDonutProps {
  counts: FeedbackOutcomeCounts;
}

export function FeedbackOutcomeDonut({ counts }: FeedbackOutcomeDonutProps) {
  return (
    <DonutChart
      emptyMessage="Encara no s'ha enviat cap feedback."
      slices={[
        { name: "Enviats", value: counts.sent, color: "var(--success)" },
        { name: "Fallits", value: counts.failed, color: "var(--destructive)" },
      ]}
    />
  );
}
