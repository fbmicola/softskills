"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { Competency, GroupCompetency } from "@/server/modules/competencies/competencies.types";

interface CompetenciesSectionProps {
  groupId: string;
  assigned: GroupCompetency[];
  catalog: Competency[];
  canWrite: boolean;
  /** Whether the group already has grades — saving weights then warns first. */
  hasGrades: boolean;
}

interface Row {
  competencyId: string;
  name: string;
  weight: number;
}

export function CompetenciesSection({
  groupId,
  assigned,
  catalog,
  canWrite,
  hasGrades,
}: CompetenciesSectionProps) {
  const router = useRouter();

  const [rows, setRows] = useState<Row[]>(
    assigned.map((a) => ({ competencyId: a.competencyId, name: a.name, weight: a.weight })),
  );
  const [toAdd, setToAdd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const sum = rows.reduce((total, row) => total + (Number.isFinite(row.weight) ? row.weight : 0), 0);
  const isEmpty = rows.length === 0;
  const balanced = isEmpty || sum === 100;

  const assignedIds = useMemo(() => new Set(rows.map((r) => r.competencyId)), [rows]);
  const available = catalog.filter((c) => !assignedIds.has(c.id));

  function addCompetency() {
    if (!toAdd) return;
    const competency = catalog.find((c) => c.id === toAdd);
    if (!competency) return;
    setRows([...rows, { competencyId: competency.id, name: competency.name, weight: 1 }]);
    setToAdd("");
  }

  function removeRow(competencyId: string) {
    setRows(rows.filter((r) => r.competencyId !== competencyId));
  }

  function setWeight(competencyId: string, value: string) {
    const weight = value === "" ? Number.NaN : Number.parseInt(value, 10);
    setRows(rows.map((r) => (r.competencyId === competencyId ? { ...r, weight } : r)));
  }

  // When the group already has grades, changing weights alters every final
  // score, so confirm first; otherwise save directly.
  function requestSave() {
    if (hasGrades) setConfirmOpen(true);
    else void doSave();
  }

  async function doSave() {
    setSaving(true);
    setError(null);

    const response = await fetch(`/api/groups/${groupId}/competencies`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: rows.map((r) => ({ competencyId: r.competencyId, weight: r.weight })),
      }),
    });

    setSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(extractApiErrorMessage(data, "No s'han pogut desar les capacitats."));
      return;
    }

    router.refresh();
  }

  if (!canWrite) {
    return (
      <div className="mt-4">
        {isEmpty ? (
          <p className="text-sm text-muted-foreground">
            Aquest grup encara no té capacitats assignades.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {rows.map((row) => (
              <li
                key={row.competencyId}
                className="flex items-center justify-between rounded-radius border border-border px-3 py-2 text-sm"
              >
                <span>{row.name}</span>
                <span className="text-muted-foreground">{row.weight}%</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.competencyId}
              className="flex items-center gap-3 rounded-radius border border-border px-3 py-2 text-sm"
            >
              <span className="flex-1">{row.name}</span>
              <Input
                type="number"
                min={1}
                max={100}
                value={Number.isFinite(row.weight) ? row.weight : ""}
                onChange={(e) => setWeight(row.competencyId, e.target.value)}
                className="w-20"
                aria-label={`Pes de ${row.name}`}
              />
              <span className="text-muted-foreground">%</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeRow(row.competencyId)}
                aria-label={`Treure ${row.name}`}
                title="Treure capacitat"
                className="text-destructive hover:text-destructive"
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {available.length > 0 && (
        <div className="flex items-center gap-2">
          <select
            value={toAdd}
            onChange={(e) => setToAdd(e.target.value)}
            className="h-control-md flex-1 rounded-radius border border-border bg-surface px-3 text-sm"
            aria-label="Afegir capacitat"
          >
            <option value="">Afegeix una capacitat…</option>
            {available.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={addCompetency}
            disabled={!toAdd}
            aria-label="Afegir capacitat"
            title="Afegir capacitat"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <span className={`text-sm ${balanced ? "text-muted-foreground" : "text-destructive"}`}>
          Suma: {sum}% / 100%
          {isEmpty && " (grup sense capacitats)"}
        </span>
        <Button type="button" onClick={requestSave} disabled={saving || !balanced}>
          Desar capacitats
        </Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Canviar els pesos"
        description="Aquest grup ja té notes. Canviar els pesos recalcularà la nota final de tots els alumnes del grup."
        confirmLabel="Desar igualment"
        pending={saving}
        onConfirm={() => {
          setConfirmOpen(false);
          void doSave();
        }}
      />
    </div>
  );
}
