"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { ObserverCandidate, ObserverSummary } from "@/server/modules/groups/groups.types";

interface ObserverManagerProps {
  groupId: string;
  canWrite: boolean;
  /** Called after every successful add/remove, e.g. so a caller can refresh a group list's observer count. */
  onChange?: () => void;
}

/**
 * Add/remove UI for a group's observers, shared by the admin group-edit
 * dialog and the group page's "Gestiona observadors" dialog. Fetches its own
 * data (observers + candidates) from the group's observer endpoints and
 * renders a compact, internally scrollable list regardless of team size.
 */
export function ObserverManager({ groupId, canWrite, onChange }: ObserverManagerProps) {
  const [observers, setObservers] = useState<ObserverSummary[]>([]);
  const [candidates, setCandidates] = useState<ObserverCandidate[]>([]);
  const [observerToAdd, setObserverToAdd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const [observersResponse, candidatesResponse] = await Promise.all([
      fetch(`/api/groups/${groupId}/observers`),
      fetch(`/api/groups/${groupId}/observer-candidates`),
    ]);

    if (observersResponse.ok) setObservers(await observersResponse.json());
    if (candidatesResponse.ok) setCandidates(await candidatesResponse.json());
  }

  useEffect(() => {
    setLoading(true);
    refresh().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  async function handleAdd() {
    if (!observerToAdd) return;
    setError(null);

    const response = await fetch(`/api/groups/${groupId}/observers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: observerToAdd }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(extractApiErrorMessage(data, "No s'ha pogut afegir l'observador."));
      return;
    }

    setObserverToAdd("");
    await refresh();
    onChange?.();
  }

  async function handleRemove(userId: string) {
    setError(null);

    const response = await fetch(`/api/groups/${groupId}/observers/${userId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(extractApiErrorMessage(data, "No s'ha pogut treure l'observador."));
      return;
    }

    await refresh();
    onChange?.();
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Carregant observadors…</p>;
  }

  return (
    <div className="flex flex-col gap-[var(--space-2)]">
      <ul className="flex max-h-[calc(var(--control-height-sm)*6)] flex-col gap-[var(--space-1)] overflow-y-auto">
        {observers.map((o) => (
          <li
            key={o.id}
            className="flex items-center justify-between rounded-radius border border-border px-[var(--space-3)] py-[var(--space-2)] text-sm"
          >
            <span>{o.name}</span>
            {canWrite && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => handleRemove(o.id)}
                aria-label={`Treure ${o.name} com a observador`}
                title="Treure observador"
                className="text-destructive hover:text-destructive"
              >
                <X className="size-4" />
              </Button>
            )}
          </li>
        ))}
        {observers.length === 0 && (
          <li className="text-sm text-muted-foreground">Sense observadors.</li>
        )}
      </ul>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {canWrite && candidates.length > 0 && (
        <div className="mt-[var(--space-1)] flex items-center gap-[var(--space-2)]">
          <select
            value={observerToAdd}
            onChange={(e) => setObserverToAdd(e.target.value)}
            className="h-control-md flex-1 rounded-radius border border-border bg-surface px-[var(--space-3)] text-sm"
          >
            <option value="">Selecciona un usuari</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleAdd}
            disabled={!observerToAdd}
            aria-label="Afegir observador"
            title="Afegir observador"
          >
            <Plus className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
