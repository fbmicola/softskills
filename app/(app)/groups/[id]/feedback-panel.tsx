"use client";

import { useEffect, useState } from "react";
import { Mail, RotateCcw, Send } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { extractApiErrorMessage } from "@/lib/api-error";
import type {
  FeedbackPreview,
  FeedbackSendResult,
  OmittedEntry,
  PreviewEntry,
} from "@/server/modules/feedback/feedback.service";

interface FeedbackPanelProps {
  groupId: string;
  canWrite: boolean;
}

const REASON_LABEL: Record<OmittedEntry["reason"], string> = {
  "missing-grades": "Falten notes",
  "missing-email": "Falta correu",
};

type Row =
  | ({ kind: "eligible" } & PreviewEntry)
  | ({ kind: "omitted" } & OmittedEntry);

function rowKey(row: Row): string {
  return row.studentId;
}

export function FeedbackPanel({ groupId, canWrite }: FeedbackPanelProps) {
  const [preview, setPreview] = useState<FeedbackPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  // Ephemeral, page-only edits (studentId -> body). Never saved anywhere;
  // lost on navigation/reload by design. Absent entry = template body.
  const [edits, setEdits] = useState<Map<string, string>>(new Map());

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendResult, setSendResult] = useState<FeedbackSendResult | null>(null);

  async function refresh() {
    setLoadError(null);
    const response = await fetch(`/api/groups/${groupId}/feedback/preview`);
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setLoadError(extractApiErrorMessage(data, "No s'ha pogut carregar el feedback."));
      return;
    }
    setPreview(await response.json());
  }

  useEffect(() => {
    setLoading(true);
    refresh().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  function toggleExpanded(studentId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  function updateEdit(studentId: string, body: string) {
    setEdits((prev) => new Map(prev).set(studentId, body));
  }

  function restoreTemplate(studentId: string) {
    setEdits((prev) => {
      const next = new Map(prev);
      next.delete(studentId);
      return next;
    });
  }

  async function confirmSend() {
    setSending(true);
    setSendError(null);

    const eligibleIds = new Set(preview?.eligible.map((s) => s.studentId) ?? []);
    const overrides = [...edits.entries()]
      .filter(([studentId]) => eligibleIds.has(studentId))
      .map(([studentId, body]) => ({ studentId, body }));

    const response = await fetch(`/api/groups/${groupId}/feedback/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(overrides.length > 0 ? { overrides } : {}),
    });

    setSending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setSendError(extractApiErrorMessage(data, "No s'ha pogut enviar el feedback."));
      return;
    }

    const result: FeedbackSendResult = await response.json();
    setSendResult(result);
    setConfirmOpen(false);
    setEdits(new Map());
    await refresh();
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Carregant feedback…</p>;
  }

  if (loadError || !preview) {
    return <p className="text-sm text-destructive">{loadError ?? "No s'ha pogut carregar el feedback."}</p>;
  }

  const rows: Row[] = [
    ...preview.eligible.map((s): Row => ({ kind: "eligible", ...s })),
    ...preview.omitted.map((s): Row => ({ kind: "omitted", ...s })),
  ];

  const columns: DataTableColumn<Row>[] = [
    {
      key: "name",
      header: "Nom",
      render: (r) => `${r.firstName} ${r.lastName}`,
      sortable: true,
    },
    {
      key: "status",
      header: "Estat",
      render: (r) =>
        r.kind === "eligible" ? (
          <span className="text-success">Llest per enviar</span>
        ) : (
          <span className="text-muted-foreground">{REASON_LABEL[r.reason]}</span>
        ),
      sortable: true,
      sortValue: (r) => (r.kind === "eligible" ? 0 : 1),
    },
    {
      key: "preview",
      header: "Previsualització",
      render: (r) =>
        r.kind === "eligible" ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => toggleExpanded(r.studentId)}
            aria-label={`Previsualitza el correu de ${r.firstName} ${r.lastName}`}
            title="Previsualitza"
          >
            <Mail className="size-4" />
          </Button>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {canWrite && (
        <div className="flex flex-wrap items-center gap-2 rounded-radius-lg border border-border p-3">
          <span className="text-sm">
            {preview.eligible.length} alumnes llestos per enviar
            {preview.omitted.length > 0 && ` · ${preview.omitted.length} omesos`}
          </span>
          <Button
            type="button"
            onClick={() => {
              setSendError(null);
              setSendResult(null);
              setConfirmOpen(true);
            }}
            disabled={preview.eligible.length === 0}
          >
            <Send className="size-4" />
            Enviar feedback
          </Button>
        </div>
      )}

      {sendResult && (
        <p className="text-sm text-success">
          S&apos;ha enviat el feedback correctament a {sendResult.sentCount} alumnes.
          {sendResult.failed.length > 0 &&
            ` No s'ha pogut enviar a ${sendResult.failed.length}: ${sendResult.failed
              .map((f) => `${f.firstName} ${f.lastName}`)
              .join(", ")}.`}
          {sendResult.omitted.length > 0 &&
            ` S'han omès ${sendResult.omitted.length} alumnes sense elegibilitat.`}
        </p>
      )}

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={rowKey}
        searchText={(r) => `${r.firstName} ${r.lastName}`}
        searchPlaceholder="Cerca alumnes…"
        emptyMessage="Aquest grup encara no té alumnes."
        renderRowExtra={(r) => {
          if (r.kind !== "eligible" || !expanded.has(r.studentId)) return undefined;
          const isEdited = edits.has(r.studentId);
          return (
            <div className="rounded-radius border border-border bg-surface p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{r.subject}</p>
                {canWrite && isEdited && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => restoreTemplate(r.studentId)}
                  >
                    <RotateCcw className="size-4" />
                    Restaura plantilla
                  </Button>
                )}
              </div>
              {canWrite ? (
                <textarea
                  value={edits.get(r.studentId) ?? r.body}
                  onChange={(e) => updateEdit(r.studentId, e.target.value)}
                  rows={8}
                  className="mt-1 w-full rounded-radius border border-border bg-surface p-2 text-sm text-foreground"
                  aria-label={`Cos del correu de ${r.firstName} ${r.lastName}`}
                />
              ) : (
                <p className="mt-1 whitespace-pre-line text-muted-foreground">{r.body}</p>
              )}
            </div>
          );
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!sending) {
            setConfirmOpen(open);
            if (!open) setSendError(null);
          }
        }}
        title="Enviar feedback"
        description={`S'enviarà un correu a ${preview.eligible.length} alumnes. ${
          preview.omitted.length > 0
            ? `Se n'ometen ${preview.omitted.length} (${preview.omitted
                .map((s) => `${s.firstName} ${s.lastName}: ${REASON_LABEL[s.reason]}`)
                .join(", ")}).`
            : "No hi ha cap alumne omès."
        }`}
        confirmLabel={sending ? "Enviant…" : "Enviar"}
        error={sendError}
        pending={sending}
        onConfirm={confirmSend}
      />
    </div>
  );
}
