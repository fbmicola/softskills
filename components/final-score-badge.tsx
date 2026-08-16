import type { FinalScore } from "@/server/modules/grades/grades.calc";

interface FinalScoreBadgeProps {
  score: FinalScore | null;
}

/**
 * The rounded final score badge (soft success/destructive tint), or an em
 * dash when the student's evaluation is incomplete. Shared between the
 * Avaluació matrix and the read-only snapshot view, table and card layouts.
 */
export function FinalScoreBadge({ score }: FinalScoreBadgeProps) {
  if (score === null) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span
      className={`inline-block rounded-radius px-2 py-0.5 text-sm font-medium ${
        score.rounded >= 5 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
      }`}
    >
      {score.rounded}
    </span>
  );
}
