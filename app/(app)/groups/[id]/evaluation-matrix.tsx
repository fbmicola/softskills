"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { FinalScoreBadge } from "@/components/final-score-badge";
import { StudentGradeCard } from "@/components/student-grade-card";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractApiErrorMessage } from "@/lib/api-error";
import { finalScore, type CompetencyWeight, type FinalScore } from "@/server/modules/grades/grades.calc";
import type { EvaluationMatrix as MatrixData } from "@/server/modules/grades/grades.types";

interface EvaluationMatrixProps {
  groupId: string;
  matrix: MatrixData;
  canWrite: boolean;
}

type GradeMap = Record<string, Record<string, number>>; // studentId -> colId -> grade

function buildGradeMap(matrix: MatrixData): GradeMap {
  const map: GradeMap = {};
  for (const row of matrix.rows) map[row.studentId] = { ...row.grades };
  return map;
}

export function EvaluationMatrix({ groupId, matrix, canWrite }: EvaluationMatrixProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Local cell state reconciled to the server props: when the server data
  // changes (a cell save's refresh, or a snapshot restore), reset to it so the
  // matrix reflects the current grades/weights instead of pre-change values.
  const propsSig = useMemo(
    () => JSON.stringify(matrix.rows.map((r) => [r.studentId, r.grades])),
    [matrix.rows],
  );
  const [state, setState] = useState(() => ({ sig: propsSig, grades: buildGradeMap(matrix) }));
  if (state.sig !== propsSig) {
    setState({ sig: propsSig, grades: buildGradeMap(matrix) });
  }
  const grades = state.grades;

  function setCell(studentId: string, colId: string, value: number | undefined) {
    setState((prev) => {
      const studentGrades = { ...(prev.grades[studentId] ?? {}) };
      if (value === undefined) delete studentGrades[colId];
      else studentGrades[colId] = value;
      return { sig: prev.sig, grades: { ...prev.grades, [studentId]: studentGrades } };
    });
  }

  const weights: CompetencyWeight[] = useMemo(
    () => matrix.columns.map((c) => ({ groupCompetencyId: c.groupCompetencyId, weight: c.weight })),
    [matrix.columns],
  );

  function finalFor(studentId: string): FinalScore | null {
    const gradeMap = new Map(Object.entries(grades[studentId] ?? {}));
    return finalScore(weights, gradeMap);
  }

  const filtered = matrix.rows.filter((row) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${row.firstName} ${row.lastName}`.toLowerCase().includes(q);
  });

  const completeCount = matrix.rows.filter((r) => finalFor(r.studentId) !== null).length;

  function gradeInput(row: MatrixData["rows"][number], col: MatrixData["columns"][number]) {
    const value = grades[row.studentId]?.[col.groupCompetencyId];
    return (
      <Input
        type="number"
        min={0}
        max={10}
        step={0.1}
        value={value === undefined ? "" : String(value)}
        disabled={!canWrite}
        onChange={(e) => onCellChange(row.studentId, col.groupCompetencyId, e.target.value)}
        onBlur={() => saveCell(row.studentId, col.groupCompetencyId)}
        className="w-20"
        aria-label={`Nota de ${row.firstName} ${row.lastName} a ${col.name}`}
      />
    );
  }

  function serverGrade(studentId: string, colId: string): number | undefined {
    return matrix.rows.find((r) => r.studentId === studentId)?.grades[colId];
  }

  function onCellChange(studentId: string, colId: string, raw: string) {
    const trimmed = raw.trim();
    const parsed = trimmed === "" ? undefined : Number(trimmed);
    setCell(studentId, colId, parsed === undefined || Number.isNaN(parsed) ? undefined : parsed);
  }

  async function saveCell(studentId: string, colId: string) {
    setError(null);
    const localValue = grades[studentId]?.[colId];
    const nextValue = localValue === undefined ? null : localValue;

    // No change vs the server value → skip.
    if ((nextValue ?? undefined) === serverGrade(studentId, colId)) return;

    const response = await fetch(`/api/groups/${groupId}/grades`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, groupCompetencyId: colId, grade: nextValue }),
    });

    if (!response.ok) {
      // Revert the cell to the server value.
      setCell(studentId, colId, serverGrade(studentId, colId));
      const data = await response.json().catch(() => null);
      setError(extractApiErrorMessage(data, "No s'ha pogut desar la nota."));
      return;
    }

    router.refresh();
  }

  if (matrix.columns.length === 0) {
    return (
      <div className="rounded-radius-lg border border-dashed border-border p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Assigna capacitats al grup (pestanya Capacitats) per poder avaluar.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca alumnes…"
          aria-label="Cerca alumnes"
          className="max-w-xs"
        />
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            {completeCount}/{matrix.totalCount} completes
          </span>
          <a
            href={`/api/groups/${groupId}/evaluation/export`}
            className={buttonVariants({ variant: "outline" })}
          >
            <Download className="size-4" />
            Exportar xlsx
          </a>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/*
        Below `md`: one card per student instead of a horizontally scrolling
        table. At `md` and up: the normal table, unchanged.
      */}
      <div className="grid gap-3 md:hidden">
        {filtered.map((row) => (
          <StudentGradeCard
            key={row.studentId}
            name={`${row.firstName} ${row.lastName}`}
            rows={matrix.columns.map((col) => ({
              key: col.groupCompetencyId,
              label: `${col.name} (${col.weight}%)`,
              value: gradeInput(row, col),
            }))}
            final={<FinalScoreBadge score={finalFor(row.studentId)} />}
          />
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-radius-lg border border-border md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="p-2 text-left font-medium">Alumne</th>
              {matrix.columns.map((col) => (
                <th key={col.groupCompetencyId} className="p-2 text-left font-medium">
                  {col.name}
                  <span className="ml-1 text-xs text-muted-foreground">({col.weight}%)</span>
                </th>
              ))}
              <th className="p-2 text-left font-medium">Final</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.studentId} className="border-b border-border odd:bg-row-alt">
                <td className="whitespace-nowrap p-2">
                  {row.firstName} {row.lastName}
                </td>
                {matrix.columns.map((col) => (
                  <td key={col.groupCompetencyId} className="p-2">
                    {gradeInput(row, col)}
                  </td>
                ))}
                <td className="p-2">
                  <FinalScoreBadge score={finalFor(row.studentId)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
