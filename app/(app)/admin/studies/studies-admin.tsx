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
import type { Study } from "@/server/modules/studies/studies.types";

interface StudiesAdminProps {
  studies: Study[];
}

interface FormState {
  name: string;
  numCourses: string;
}

function emptyForm(): FormState {
  return { name: "", numCourses: "" };
}

export function StudiesAdmin({ studies }: StudiesAdminProps) {
  const router = useRouter();

  const [editing, setEditing] = useState<Study | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Study | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(study: Study) {
    setEditing(study);
    setForm({ name: study.name, numCourses: String(study.numCourses) });
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    const body = { name: form.name, numCourses: Number(form.numCourses) };
    const url = editing ? `/api/studies/${editing.id}` : "/api/studies";
    const response = await fetch(url, {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    setSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setFormError(extractApiErrorMessage(data, "No s'ha pogut desar l'estudi."));
      return;
    }

    setDialogOpen(false);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletePending(true);
    setDeleteError(null);

    const response = await fetch(`/api/studies/${deleting.id}`, { method: "DELETE" });
    setDeletePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setDeleteError(extractApiErrorMessage(data, "No s'ha pogut esborrar l'estudi."));
      return;
    }

    setDeleting(null);
    router.refresh();
  }

  const columns: DataTableColumn<Study>[] = [
    { key: "name", header: "Nom", render: (s) => s.name, sortable: true },
    {
      key: "numCourses",
      header: "Cursos",
      render: (s) => s.numCourses,
      sortable: true,
      sortValue: (s) => s.numCourses,
    },
  ];

  return (
    <>
      <DataTable
        rows={studies}
        columns={columns}
        rowKey={(s) => s.id}
        searchPlaceholder="Cerca estudis…"
        emptyMessage="No hi ha estudis."
        toolbar={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Nou estudi
          </Button>
        }
        renderActions={(s) => (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => openEdit(s)}
              aria-label="Editar estudi"
              title="Editar"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setDeleting(s);
                setDeleteError(null);
              }}
              aria-label="Esborrar estudi"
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
        title={editing ? "Editar estudi" : "Nou estudi"}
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
            <FieldLabel required>Nombre de cursos</FieldLabel>
            <Input
              type="number"
              min={1}
              step={1}
              value={form.numCourses}
              onChange={(e) => setForm({ ...form, numCourses: e.target.value })}
              required
            />
          </label>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel·lar
            </Button>
            <Button type="submit" disabled={saving}>
              {editing ? "Desar canvis" : "Crear estudi"}
            </Button>
          </div>
        </form>
      </EditDialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Esborrar estudi"
        description={deleting ? `Segur que vols esborrar l'estudi ${deleting.name}?` : undefined}
        error={deleteError}
        pending={deletePending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
