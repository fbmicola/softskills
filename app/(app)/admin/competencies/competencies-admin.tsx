"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EditDialog } from "@/components/edit-dialog";
import { FieldLabel } from "@/components/field-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { Competency } from "@/server/modules/competencies/competencies.types";

interface CompetenciesAdminProps {
  competencies: Competency[];
}

interface FormState {
  name: string;
  description: string;
}

function emptyForm(): FormState {
  return { name: "", description: "" };
}

export function CompetenciesAdmin({ competencies }: CompetenciesAdminProps) {
  const router = useRouter();

  const [editing, setEditing] = useState<Competency | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Competency | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(competency: Competency) {
    setEditing(competency);
    setForm({ name: competency.name, description: competency.description ?? "" });
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    const body = { name: form.name, description: form.description };
    const url = editing ? `/api/competencies/${editing.id}` : "/api/competencies";
    const response = await fetch(url, {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    setSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setFormError(extractApiErrorMessage(data, "No s'ha pogut desar la capacitat."));
      return;
    }

    setDialogOpen(false);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletePending(true);
    setDeleteError(null);

    const response = await fetch(`/api/competencies/${deleting.id}`, { method: "DELETE" });
    setDeletePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setDeleteError(extractApiErrorMessage(data, "No s'ha pogut esborrar la capacitat."));
      return;
    }

    setDeleting(null);
    router.refresh();
  }

  const columns: DataTableColumn<Competency>[] = [
    { key: "name", header: "Nom", render: (c) => c.name, sortable: true },
    {
      key: "description",
      header: "Descripció",
      render: (c) => c.description ?? "—",
      sortable: true,
    },
  ];

  return (
    <>
      <DataTable
        rows={competencies}
        columns={columns}
        rowKey={(c) => c.id}
        searchPlaceholder="Cerca capacitats…"
        emptyMessage="No hi ha capacitats."
        toolbar={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Nova capacitat
          </Button>
        }
        renderActions={(c) => (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => openEdit(c)}
              aria-label="Editar capacitat"
              title="Editar"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setDeleting(c);
                setDeleteError(null);
              }}
              aria-label="Esborrar capacitat"
              title="Esborrar"
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      />

      <EditDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Editar capacitat" : "Nova capacitat"}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <FieldLabel required>Nom</FieldLabel>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Descripció (opcional)
            <Input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel·lar
            </Button>
            <Button type="submit" disabled={saving}>
              {editing ? "Desar canvis" : "Crear capacitat"}
            </Button>
          </div>
        </form>
      </EditDialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Esborrar capacitat"
        description={
          deleting ? `Segur que vols esborrar la capacitat ${deleting.name}?` : undefined
        }
        error={deleteError}
        pending={deletePending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
