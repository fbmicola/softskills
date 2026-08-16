import type { ReactNode } from "react";

interface StudentGradeCardRow {
  key: string;
  label: string;
  value: ReactNode;
}

interface StudentGradeCardProps {
  name: string;
  rows: StudentGradeCardRow[];
  final: ReactNode;
}

/**
 * Tokenized card shell for the Avaluació matrix's mobile layout: a student's
 * name as the header, one row per competency ("nom (pes%)" label + grade
 * cell), and the final score at the bottom. Used below `md` by both the live,
 * editable matrix and the read-only snapshot view — callers supply the row
 * `value` (editable input vs plain text) and `final` node.
 */
export function StudentGradeCard({ name, rows, final }: StudentGradeCardProps) {
  return (
    <div className="rounded-radius-lg border border-border p-4">
      <p className="font-medium">{name}</p>
      <dl className="mt-3 flex flex-col gap-2">
        {rows.map((row) => (
          <div key={row.key} className="flex items-center justify-between gap-4 text-sm">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-center justify-between gap-4 border-t border-border pt-3 text-sm">
        <dt className="text-muted-foreground">Final</dt>
        <dd>{final}</dd>
      </div>
    </div>
  );
}
