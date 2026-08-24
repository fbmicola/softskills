"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightLeft, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type DataTableColumn, type DataTableSelection } from "@/components/data-table";
import { EditDialog } from "@/components/edit-dialog";
import { FieldLabel } from "@/components/field-label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { ImportSummary } from "@/server/modules/student-import/student-import.types";
import type { Student } from "@/server/modules/students/students.types";
import type { DestinationGroup } from "./group-dashboard";

interface StudentsManagerProps {
  groupId: string;
  students: Student[];
  canWrite: boolean;
  isAdmin: boolean;
  destinationGroups: DestinationGroup[];
}

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  birthDate: string;
  locality: string;
  postalAddress: string;
}

function emptyForm(): FormState {
  return { firstName: "", lastName: "", email: "", birthDate: "", locality: "", postalAddress: "" };
}

function formForStudent(student: Student): FormState {
  return {
    firstName: student.firstName,
    lastName: student.lastName,
    email: student.email ?? "",
    birthDate: student.birthDate ?? "",
    locality: student.locality ?? "",
    postalAddress: student.postalAddress ?? "",
  };
}

function photoUrl(groupId: string, studentId: string): string {
  return `/api/groups/${groupId}/students/${studentId}/photo`;
}

export function StudentsManager({
  groupId,
  students,
  canWrite,
  isAdmin,
  destinationGroups,
}: StudentsManagerProps) {
  const router = useRouter();

  const [editing, setEditing] = useState<Student | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Student | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [importPending, setImportPending] = useState(false);

  // Optimistic overrides for the per-row promotes toggle (id -> value).
  const [promotesOverrides, setPromotesOverrides] = useState<Record<string, boolean>>({});
  const [promotesError, setPromotesError] = useState<string | null>(null);

  const [moveDestinationId, setMoveDestinationId] = useState(destinationGroups[0]?.id ?? "");
  const [moveConfirmOpen, setMoveConfirmOpen] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [movePending, setMovePending] = useState(false);

  // Free multi-selection for bulk actions (moure / esborrar). Selection is
  // kept by student id across search/sort/page changes — DataTable never
  // prunes it, so it can include ids currently hidden by the active filter.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkMoveDestinationId, setBulkMoveDestinationId] = useState(
    destinationGroups[0]?.id ?? "",
  );
  const [bulkMoveConfirmOpen, setBulkMoveConfirmOpen] = useState(false);
  const [bulkMoveError, setBulkMoveError] = useState<string | null>(null);
  const [bulkMovePending, setBulkMovePending] = useState(false);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState<string | null>(null);
  const [bulkDeletePending, setBulkDeletePending] = useState(false);

  function promotesOf(student: Student): boolean {
    return promotesOverrides[student.id] ?? student.promotes;
  }

  async function togglePromotes(student: Student, next: boolean) {
    setPromotesError(null);
    setPromotesOverrides((prev) => ({ ...prev, [student.id]: next }));

    const response = await fetch(
      `/api/groups/${groupId}/students/${student.id}/promotes`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promotes: next }),
      },
    );

    if (!response.ok) {
      // Revert the optimistic change and surface a plain-Catalan error.
      setPromotesOverrides((prev) => {
        const rest = { ...prev };
        delete rest[student.id];
        return rest;
      });
      const data = await response.json().catch(() => null);
      setPromotesError(
        extractApiErrorMessage(data, "No s'ha pogut desar la promoció de l'alumne."),
      );
      return;
    }

    router.refresh();
  }

  const promotedStudents = students.filter((s) => promotesOf(s));
  const moveDestination = destinationGroups.find((g) => g.id === moveDestinationId) ?? null;

  async function confirmMove() {
    if (promotedStudents.length === 0 || !moveDestination) return;
    setMovePending(true);
    setMoveError(null);

    const response = await fetch(`/api/groups/${groupId}/students/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentIds: promotedStudents.map((s) => s.id),
        destinationGroupId: moveDestination.id,
      }),
    });

    setMovePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setMoveError(extractApiErrorMessage(data, "No s'ha pogut moure l'alumnat."));
      return;
    }

    setMoveConfirmOpen(false);
    router.refresh();
  }

  const bulkMoveDestination = destinationGroups.find((g) => g.id === bulkMoveDestinationId) ?? null;

  async function confirmBulkMove() {
    if (selectedIds.size === 0 || !bulkMoveDestination) return;
    setBulkMovePending(true);
    setBulkMoveError(null);

    const response = await fetch(`/api/groups/${groupId}/students/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentIds: [...selectedIds],
        destinationGroupId: bulkMoveDestination.id,
      }),
    });

    setBulkMovePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setBulkMoveError(extractApiErrorMessage(data, "No s'ha pogut moure l'alumnat."));
      return;
    }

    setBulkMoveConfirmOpen(false);
    setSelectedIds(new Set());
    router.refresh();
  }

  async function confirmBulkDelete() {
    if (selectedIds.size === 0) return;
    setBulkDeletePending(true);
    setBulkDeleteError(null);

    const response = await fetch(`/api/groups/${groupId}/students/bulk-delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentIds: [...selectedIds] }),
    });

    setBulkDeletePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setBulkDeleteError(extractApiErrorMessage(data, "No s'ha pogut esborrar l'alumnat."));
      return;
    }

    setBulkDeleteConfirmOpen(false);
    setSelectedIds(new Set());
    router.refresh();
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setPhotoFile(null);
    setRemovePhoto(false);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(student: Student) {
    setEditing(student);
    setForm(formForStudent(student));
    setPhotoFile(null);
    setRemovePhoto(false);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    const body = {
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      birthDate: form.birthDate,
      locality: form.locality,
      postalAddress: form.postalAddress,
      // Preserve the current promotes value on edit (the flag is toggled from
      // the list, not this form); new students default to not promoting.
      promotes: editing ? editing.promotes : false,
    };

    const base = `/api/groups/${groupId}/students`;
    const response = await fetch(editing ? `${base}/${editing.id}` : base, {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setFormError(extractApiErrorMessage(data, "No s'ha pogut desar l'alumne."));
      setSaving(false);
      return;
    }

    const saved: Student = await response.json();
    const studentId = editing ? editing.id : saved.id;

    // Photo is a separate sub-resource: upload the new file, or remove it.
    if (photoFile) {
      const formData = new FormData();
      formData.append("photo", photoFile);
      const photoResponse = await fetch(`${base}/${studentId}/photo`, {
        method: "POST",
        body: formData,
      });
      if (!photoResponse.ok) {
        const data = await photoResponse.json().catch(() => null);
        setFormError(extractApiErrorMessage(data, "No s'ha pogut desar la foto."));
        setSaving(false);
        return;
      }
    } else if (removePhoto && editing?.hasPhoto) {
      await fetch(`${base}/${studentId}/photo`, { method: "DELETE" });
    }

    setSaving(false);
    setDialogOpen(false);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletePending(true);
    setDeleteError(null);

    const response = await fetch(`/api/groups/${groupId}/students/${deleting.id}`, {
      method: "DELETE",
    });
    setDeletePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setDeleteError(extractApiErrorMessage(data, "No s'ha pogut esborrar l'alumne."));
      return;
    }

    setDeleting(null);
    router.refresh();
  }

  function openImport() {
    setImportFile(null);
    setImportError(null);
    setImportSummary(null);
    setImportOpen(true);
  }

  async function handleImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!importFile) return;

    setImportPending(true);
    setImportError(null);
    setImportSummary(null);

    const formData = new FormData();
    formData.append("file", importFile);

    const response = await fetch(`/api/groups/${groupId}/students/import`, {
      method: "POST",
      body: formData,
    });

    setImportPending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setImportError(extractApiErrorMessage(data, "No s'ha pogut importar el fitxer."));
      return;
    }

    const summary: ImportSummary = await response.json();
    setImportSummary(summary);
    setImportFile(null);
    router.refresh();
  }

  const columns: DataTableColumn<Student>[] = [
    {
      key: "photo",
      header: "Foto",
      render: (s) => (
        <Avatar className="size-8">
          {s.hasPhoto && <AvatarImage src={photoUrl(groupId, s.id)} alt="" />}
          <AvatarFallback>{s.firstName.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
      ),
    },
    {
      key: "name",
      header: "Nom",
      render: (s) => `${s.firstName} ${s.lastName}`,
      sortable: true,
    },
    { key: "email", header: "Email", render: (s) => s.email ?? "—", sortable: true },
    {
      key: "birthDate",
      header: "Data de naixement",
      render: (s) => s.birthDate ?? "—",
      sortable: true,
    },
    { key: "locality", header: "Localitat", render: (s) => s.locality ?? "—", sortable: true },
    {
      key: "promotes",
      header: "Promociona",
      render: (s) => (
        <input
          type="checkbox"
          checked={promotesOf(s)}
          disabled={!canWrite}
          onChange={(e) => togglePromotes(s, e.target.checked)}
          aria-label={`Promociona ${s.firstName} ${s.lastName}`}
        />
      ),
    },
  ];

  const currentPhoto = editing?.hasPhoto && !removePhoto && !photoFile;

  const selection: DataTableSelection | undefined = canWrite
    ? { selectedKeys: selectedIds, onSelectedKeysChange: setSelectedIds }
    : undefined;

  return (
    <>
      {promotesError && <p className="mb-2 text-sm text-destructive">{promotesError}</p>}
      {isAdmin && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-radius-lg border border-border p-3">
          <span className="text-sm">Moure l&apos;alumnat que promociona a…</span>
          <select
            value={moveDestinationId}
            onChange={(e) => setMoveDestinationId(e.target.value)}
            disabled={destinationGroups.length === 0 || promotedStudents.length === 0}
            className="h-control-md rounded-radius border border-border bg-surface px-3 text-sm disabled:opacity-50"
          >
            {destinationGroups.length === 0 && <option value="">No hi ha altres grups</option>}
            {destinationGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.code})
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setMoveError(null);
              setMoveConfirmOpen(true);
            }}
            disabled={destinationGroups.length === 0 || promotedStudents.length === 0}
          >
            <ArrowRightLeft className="size-4" />
            Moure
          </Button>
          {promotedStudents.length === 0 && (
            <span className="text-sm text-muted-foreground">Cap alumne marcat</span>
          )}
        </div>
      )}
      {selectedIds.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-radius-lg border border-border p-3">
          <span className="text-sm">
            Amb l&apos;alumnat seleccionat… ({selectedIds.size} alumnes)
          </span>
          {isAdmin && (
            <>
              <select
                value={bulkMoveDestinationId}
                onChange={(e) => setBulkMoveDestinationId(e.target.value)}
                disabled={destinationGroups.length === 0}
                className="h-control-md rounded-radius border border-border bg-surface px-3 text-sm disabled:opacity-50"
              >
                {destinationGroups.length === 0 && (
                  <option value="">No hi ha altres grups</option>
                )}
                {destinationGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.code})
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setBulkMoveError(null);
                  setBulkMoveConfirmOpen(true);
                }}
                disabled={destinationGroups.length === 0}
              >
                <ArrowRightLeft className="size-4" />
                Moure a un altre grup
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            className="text-destructive hover:text-destructive"
            onClick={() => {
              setBulkDeleteError(null);
              setBulkDeleteConfirmOpen(true);
            }}
          >
            <Trash2 className="size-4" />
            Esborrar
          </Button>
        </div>
      )}
      <DataTable
        rows={students}
        columns={columns}
        rowKey={(s) => s.id}
        searchText={(s) =>
          `${s.firstName} ${s.lastName} ${s.email ?? ""} ${s.locality ?? ""}`
        }
        searchPlaceholder="Cerca alumnes…"
        emptyMessage="Aquest grup encara no té alumnes."
        selection={selection}
        toolbar={
          canWrite ? (
            <div className="flex gap-2">
              <Button variant="outline" onClick={openImport}>
                <Upload className="size-4" />
                Importa alumnes
              </Button>
              <Button onClick={openCreate}>
                <Plus className="size-4" />
                Nou alumne
              </Button>
            </div>
          ) : undefined
        }
        renderActions={
          canWrite
            ? (s) => (
                <div className="flex justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(s)}
                    aria-label="Editar alumne"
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
                    aria-label="Esborrar alumne"
                    title="Esborrar"
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              )
            : undefined
        }
      />

      <EditDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Editar alumne" : "Nou alumne"}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <FieldLabel required>Nom</FieldLabel>
            <Input
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <FieldLabel required>Cognoms</FieldLabel>
            <Input
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Email (opcional)
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Data de naixement (opcional)
            <Input
              type="date"
              value={form.birthDate}
              onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Localitat (opcional)
            <Input
              value={form.locality}
              onChange={(e) => setForm({ ...form, locality: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Adreça postal (opcional)
            <Input
              value={form.postalAddress}
              onChange={(e) => setForm({ ...form, postalAddress: e.target.value })}
            />
          </label>

          <div className="flex flex-col gap-2 text-sm">
            <span>Foto (JPG o PNG, màxim 2 MB, opcional)</span>
            <div className="flex items-center gap-3">
              <Avatar className="size-12">
                {currentPhoto && editing && (
                  <AvatarImage src={photoUrl(groupId, editing.id)} alt="" />
                )}
                <AvatarFallback>
                  {form.firstName.slice(0, 1).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
              <Input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => {
                  setPhotoFile(e.target.files?.[0] ?? null);
                  setRemovePhoto(false);
                }}
              />
            </div>
            {editing?.hasPhoto && !photoFile && !removePhoto && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setRemovePhoto(true)}
                className="self-start"
              >
                Treure la foto
              </Button>
            )}
            {removePhoto && (
              <p className="text-muted-foreground">La foto s&apos;esborrarà en desar.</p>
            )}
          </div>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel·lar
            </Button>
            <Button type="submit" disabled={saving}>
              {editing ? "Desar canvis" : "Crear alumne"}
            </Button>
          </div>
        </form>
      </EditDialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Esborrar alumne"
        description={
          deleting
            ? `Segur que vols esborrar ${deleting.firstName} ${deleting.lastName}? S'esborraran totes les seves dades.`
            : undefined
        }
        error={deleteError}
        pending={deletePending}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={moveConfirmOpen}
        onOpenChange={(open) => {
          setMoveConfirmOpen(open);
          if (!open) setMoveError(null);
        }}
        title="Moure l'alumnat que promociona"
        description={
          moveDestination
            ? `Es mouran ${promotedStudents.length} alumnes al grup ${moveDestination.name} (${moveDestination.code}). Les seves notes es reiniciaran, es perdrà el seu historial de fotos d'avaluació d'aquest grup, i es barrejaran amb els alumnes existents del grup destí.`
            : undefined
        }
        confirmLabel="Moure"
        error={moveError}
        pending={movePending}
        onConfirm={confirmMove}
      />

      <ConfirmDialog
        open={bulkMoveConfirmOpen}
        onOpenChange={(open) => {
          setBulkMoveConfirmOpen(open);
          if (!open) setBulkMoveError(null);
        }}
        title="Moure a un altre grup"
        description={
          bulkMoveDestination
            ? `Es mouran ${selectedIds.size} alumnes al grup ${bulkMoveDestination.name} (${bulkMoveDestination.code}). Les seves notes es reiniciaran, es perdrà el seu historial de fotos d'avaluació d'aquest grup, i es barrejaran amb els alumnes existents del grup destí.`
            : undefined
        }
        confirmLabel="Moure"
        error={bulkMoveError}
        pending={bulkMovePending}
        onConfirm={confirmBulkMove}
      />

      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        onOpenChange={(open) => {
          setBulkDeleteConfirmOpen(open);
          if (!open) setBulkDeleteError(null);
        }}
        title="Esborrar l'alumnat seleccionat"
        description={`S'esborraran ${selectedIds.size} alumnes i totes les seves dades. Alguns poden no ser visibles amb el filtre actual.`}
        confirmLabel="Esborrar"
        error={bulkDeleteError}
        pending={bulkDeletePending}
        onConfirm={confirmBulkDelete}
      />

      <EditDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Importa alumnes"
        description="Puja el full exportat des d'iEduca (fitxer .xls). Només s'afegeixen alumnes nous; mai se sobreescriu ni s'esborra ningú."
      >
        <form onSubmit={handleImport} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            Fitxer d&apos;iEduca
            <Input
              type="file"
              accept=".xls"
              onChange={(e) => {
                setImportFile(e.target.files?.[0] ?? null);
                setImportError(null);
                setImportSummary(null);
              }}
              required
            />
          </label>

          {importError && <p className="text-sm text-destructive">{importError}</p>}
          {importSummary && (
            <p className="text-sm">
              S&apos;han afegit {importSummary.added} alumnes. Se n&apos;han omès{" "}
              {importSummary.skipped} perquè el correu ja existia. {importSummary.ignored}{" "}
              files no s&apos;han pogut importar.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
              Tancar
            </Button>
            <Button type="submit" disabled={importPending || !importFile}>
              Importa
            </Button>
          </div>
        </form>
      </EditDialog>
    </>
  );
}
