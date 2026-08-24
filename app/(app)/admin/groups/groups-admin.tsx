"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, GraduationCap, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EditDialog } from "@/components/edit-dialog";
import { FieldLabel } from "@/components/field-label";
import { ObserverManager } from "@/components/observer-manager";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { GroupSummary } from "@/server/modules/groups/groups.types";
import type { Study } from "@/server/modules/studies/studies.types";
import type { User } from "@/server/modules/users/users.types";

interface GroupsAdminProps {
  groups: GroupSummary[];
  users: User[];
  studies: Study[];
}

interface FormState {
  name: string;
  code: string;
  classroom: string;
  tutorId: string;
  studyId: string;
  level: string;
}

export function emptyForm(users: User[], studies: Study[]): FormState {
  return {
    name: "",
    code: "",
    classroom: "",
    tutorId: users[0]?.id ?? "",
    studyId: studies[0]?.id ?? "",
    level: studies[0] ? "1" : "",
  };
}

export function GroupsAdmin({ groups, users, studies }: GroupsAdminProps) {
  const router = useRouter();

  const [editing, setEditing] = useState<GroupSummary | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm(users, studies));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<GroupSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const selectedStudy = studies.find((s) => s.id === form.studyId) ?? null;
  const levelOptions = selectedStudy
    ? Array.from({ length: selectedStudy.numCourses }, (_, i) => i + 1)
    : [];

  function openCreate() {
    setEditing(null);
    setForm(emptyForm(users, studies));
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(group: GroupSummary) {
    const studyId = group.studyId ?? studies[0]?.id ?? "";
    const study = studies.find((s) => s.id === studyId) ?? null;
    setEditing(group);
    setForm({
      name: group.name,
      code: group.code,
      classroom: group.classroom ?? "",
      tutorId: group.tutorId,
      studyId,
      level: group.level ? String(group.level) : study ? "1" : "",
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function handleStudyChange(studyId: string) {
    const study = studies.find((s) => s.id === studyId) ?? null;
    setForm({ ...form, studyId, level: study ? "1" : "" });
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    const body = {
      name: form.name,
      code: form.code,
      classroom: form.classroom,
      tutorId: form.tutorId,
      studyId: form.studyId,
      level: Number(form.level),
    };

    const url = editing ? `/api/groups/${editing.id}` : "/api/groups";
    const response = await fetch(url, {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    setSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setFormError(extractApiErrorMessage(data, "No s'ha pogut desar el grup."));
      return;
    }

    setDialogOpen(false);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletePending(true);
    setDeleteError(null);

    const response = await fetch(`/api/groups/${deleting.id}`, { method: "DELETE" });
    setDeletePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setDeleteError(extractApiErrorMessage(data, "No s'ha pogut esborrar el grup."));
      return;
    }

    setDeleting(null);
    router.refresh();
  }

  const columns: DataTableColumn<GroupSummary>[] = [
    { key: "name", header: "Nom", render: (g) => g.name, sortable: true },
    { key: "code", header: "Codi", render: (g) => g.code, sortable: true },
    {
      key: "classroom",
      header: "Aula",
      render: (g) => g.classroom ?? "—",
      hideBelow: "md",
      sortable: true,
    },
    {
      key: "tutor",
      header: "Tutor",
      render: (g) => g.tutorName,
      hideBelow: "sm",
      sortable: true,
    },
    {
      key: "study",
      header: "Estudi",
      render: (g) => (g.studyName && g.level ? `${g.studyName} · ${g.level}` : "—"),
      hideBelow: "md",
      sortable: true,
      sortValue: (g) => g.studyName ?? "",
    },
    {
      key: "observers",
      header: "Observadors",
      render: (g) => g.observerCount,
      hideBelow: "lg",
      sortable: true,
      sortValue: (g) => g.observerCount,
    },
  ];

  return (
    <>
      <DataTable
        rows={groups}
        columns={columns}
        rowKey={(g) => g.id}
        searchPlaceholder="Cerca grups…"
        emptyMessage="No hi ha grups."
        toolbar={
          <div className="flex gap-2">
            <a
              href="/api/admin/evaluation-backup"
              className={buttonVariants({ variant: "outline" })}
            >
              <Download className="size-4" />
              Descarrega còpia de seguretat
            </a>
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              Nou grup
            </Button>
          </div>
        }
        renderActions={(g) => (
          <div className="flex justify-end gap-1">
            <Link
              href={`/groups/${g.id}`}
              className={buttonVariants({ variant: "ghost", size: "icon" })}
              aria-label="Veure alumnes"
              title="Veure alumnes"
            >
              <GraduationCap className="size-4" />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => openEdit(g)}
              aria-label="Editar grup"
              title="Editar"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setDeleting(g);
                setDeleteError(null);
              }}
              aria-label="Esborrar grup"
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
        title={editing ? "Editar grup" : "Nou grup"}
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
            <FieldLabel required>Codi</FieldLabel>
            <Input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Aula (opcional)
            <Input
              value={form.classroom}
              onChange={(e) => setForm({ ...form, classroom: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <FieldLabel required>Tutor</FieldLabel>
            <select
              value={form.tutorId}
              onChange={(e) => setForm({ ...form, tutorId: e.target.value })}
              className="h-control-md rounded-radius border border-border bg-surface px-3 text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <FieldLabel required>Estudi</FieldLabel>
            <select
              value={form.studyId}
              onChange={(e) => handleStudyChange(e.target.value)}
              className="h-control-md rounded-radius border border-border bg-surface px-3 text-sm"
            >
              {studies.length === 0 && <option value="">No hi ha estudis al catàleg</option>}
              {studies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <FieldLabel required>Nivell</FieldLabel>
            <select
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
              disabled={levelOptions.length === 0}
              className="h-control-md rounded-radius border border-border bg-surface px-3 text-sm disabled:opacity-50"
            >
              {levelOptions.length === 0 && <option value="">—</option>}
              {levelOptions.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel·lar
            </Button>
            <Button type="submit" disabled={saving}>
              {editing ? "Desar canvis" : "Crear grup"}
            </Button>
          </div>
        </form>

        {editing && (
          <div className="mt-[var(--space-2)] border-t border-border pt-[var(--space-4)]">
            <h2 className="text-sm font-medium">Observadors</h2>
            <div className="mt-[var(--space-2)]">
              <ObserverManager
                groupId={editing.id}
                canWrite
                onChange={() => router.refresh()}
              />
            </div>
          </div>
        )}
      </EditDialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Esborrar grup"
        description={deleting ? `Segur que vols esborrar el grup ${deleting.name}?` : undefined}
        error={deleteError}
        pending={deletePending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
