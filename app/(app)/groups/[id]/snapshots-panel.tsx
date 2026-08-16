"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { X } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FinalScoreBadge } from "@/components/final-score-badge";
import { StudentGradeCard } from "@/components/student-grade-card";
import { Button } from "@/components/ui/button";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { SnapshotSummary, SnapshotView } from "@/server/modules/snapshots/snapshots.types";

interface SnapshotsPanelProps {
  groupId: string;
  snapshots: SnapshotSummary[];
  canWrite: boolean;
}

export function SnapshotsPanel({ groupId, snapshots, canWrite }: SnapshotsPanelProps) {
  const router = useRouter();
  const [view, setView] = useState<SnapshotView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [deleting, setDeleting] = useState<{ id: string; date: string } | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  async function openSnapshot(id: string) {
    setError(null);
    setLoading(true);
    const response = await fetch(`/api/groups/${groupId}/snapshots/${id}`);
    setLoading(false);
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(extractApiErrorMessage(data, "No s'ha pogut obrir la foto."));
      return;
    }
    setView(await response.json());
  }

  async function restore() {
    if (!view) return;
    setRestoring(true);
    setError(null);
    const response = await fetch(
      `/api/groups/${groupId}/snapshots/${view.id}/restore`,
      { method: "POST" },
    );
    setRestoring(false);
    setConfirmOpen(false);
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(extractApiErrorMessage(data, "No s'ha pogut restaurar la foto."));
      return;
    }
    setView(null);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletePending(true);
    setError(null);
    const response = await fetch(`/api/groups/${groupId}/snapshots/${deleting.id}`, {
      method: "DELETE",
    });
    setDeletePending(false);
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(extractApiErrorMessage(data, "No s'ha pogut esborrar la foto."));
      return;
    }
    if (view?.id === deleting.id) setView(null);
    setDeleting(null);
    router.refresh();
  }

  if (snapshots.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Encara no hi ha cap foto d&apos;avaluació desada.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {snapshots.map((s) => (
          <div key={s.id} className="relative">
            <Button
              type="button"
              variant={view?.id === s.id ? "default" : "outline"}
              onClick={() => openSnapshot(s.id)}
            >
              {s.date}
            </Button>
            {canWrite && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-background text-destructive hover:text-destructive"
                aria-label="Esborrar foto"
                title="Esborrar"
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleting({ id: s.id, date: s.date });
                }}
              >
                <X className="size-2.5" />
              </Button>
            )}
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Carregant…</p>}

      {view && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">Foto del {view.date}</h3>
            {canWrite &&
              (view.restorable ? (
                <Button type="button" variant="outline" onClick={() => setConfirmOpen(true)}>
                  Restaurar
                </Button>
              ) : (
                <Button type="button" variant="outline" disabled title="Capacitats no coincidents">
                  Restaurar
                </Button>
              ))}
          </div>

          {!view.restorable && (
            <p className="text-sm text-destructive">
              No es pot restaurar: les capacitats del grup no coincideixen amb les d&apos;aquesta
              foto ({view.columns.map((c) => c.name).join(", ")}). Ajusta les capacitats del grup
              perquè coincideixin per poder restaurar-la.
            </p>
          )}

          {/*
            Below `md`: one read-only card per student, matching the live
            matrix's mobile layout. At `md` and up: the normal table.
          */}
          <div className="grid gap-3 md:hidden">
            {view.rows.map((row) => (
              <StudentGradeCard
                key={row.studentId}
                name={`${row.firstName} ${row.lastName}`}
                rows={view.columns.map((col) => ({
                  key: col.name,
                  label: `${col.name} (${col.weight}%)`,
                  value: row.grades[col.name] ?? "—",
                }))}
                final={<FinalScoreBadge score={row.final} />}
              />
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-radius-lg border border-border md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="p-2 text-left font-medium">Alumne</th>
                  {view.columns.map((col) => (
                    <th key={col.name} className="p-2 text-left font-medium">
                      {col.name}
                      <span className="ml-1 text-xs text-muted-foreground">({col.weight}%)</span>
                    </th>
                  ))}
                  <th className="p-2 text-left font-medium">Final</th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((row) => (
                  <tr key={row.studentId} className="border-b border-border odd:bg-row-alt">
                    <td className="whitespace-nowrap p-2">
                      {row.firstName} {row.lastName}
                    </td>
                    {view.columns.map((col) => (
                      <td key={col.name} className="p-2">
                        {row.grades[col.name] ?? "—"}
                      </td>
                    ))}
                    <td className="p-2">
                      <FinalScoreBadge score={row.final} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Restaurar la foto"
        description="Es reemplaçaran les notes actuals del grup per les d'aquesta foto. Els pesos actuals no canvien. Recomanem desar primer una foto de l'estat actual per no perdre res."
        confirmLabel="Restaurar"
        pending={restoring}
        onConfirm={restore}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Esborrar la foto"
        description={
          deleting ? `Segur que vols eliminar la foto del ${deleting.date}?` : undefined
        }
        pending={deletePending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
