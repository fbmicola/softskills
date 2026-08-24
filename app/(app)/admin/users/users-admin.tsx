"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EditDialog } from "@/components/edit-dialog";
import { FieldLabel } from "@/components/field-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { ImportMode, ImportSummary, SkipReason } from "@/server/modules/user-import/user-import.types";
import type {
  BulkDeleteSkipReason,
  BulkDeleteUsersResult,
} from "@/server/modules/users/users.service";
import type { LoginMethod, User } from "@/server/modules/users/users.types";

const SKIP_REASON_LABEL: Record<SkipReason, string> = {
  "missing-name": "falta nom o cognoms",
  "invalid-email": "correu mal format",
  "missing-password": "falta contrasenya",
  "password-too-short": "contrasenya massa curta",
  "duplicate-in-file": "duplicat dins el fitxer",
  "duplicate-in-db": "ja existeix un usuari amb aquest correu",
};

const BULK_DELETE_SKIP_REASON_LABEL: Record<BulkDeleteSkipReason, string> = {
  self: "no et pots esborrar a tu mateix",
  tutor: "és tutor d'un grup",
};

interface UsersAdminProps {
  users: User[];
}

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  codiDocent: string;
  loginMethod: LoginMethod;
  isAdmin: boolean;
  password: string;
}

function emptyForm(): FormState {
  return {
    firstName: "",
    lastName: "",
    email: "",
    codiDocent: "",
    loginMethod: "local",
    isAdmin: false,
    password: "",
  };
}

function formForUser(user: User): FormState {
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    codiDocent: user.codiDocent ?? "",
    loginMethod: user.loginMethod,
    isAdmin: user.isAdmin,
    password: "",
  };
}

export function UsersAdmin({ users }: UsersAdminProps) {
  const router = useRouter();

  const [editing, setEditing] = useState<User | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<User | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("google");
  const [importError, setImportError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [importPending, setImportPending] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState<string | null>(null);
  const [bulkDeletePending, setBulkDeletePending] = useState(false);
  const [bulkDeleteResult, setBulkDeleteResult] = useState<BulkDeleteUsersResult | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(user: User) {
    setEditing(user);
    setForm(formForUser(user));
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    const password = form.password.trim();
    const body: Record<string, unknown> = {
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      loginMethod: form.loginMethod,
      isAdmin: form.isAdmin,
      codiDocent: form.codiDocent,
    };
    if (form.loginMethod === "local" && password) body.password = password;

    const url = editing ? `/api/users/${editing.id}` : "/api/users";
    const response = await fetch(url, {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    // For an existing local user, a typed password is a reset via the
    // dedicated endpoint (the PATCH above only sets a password when switching
    // a google user to local).
    if (response.ok && editing && editing.loginMethod === "local" && password) {
      await fetch(`/api/users/${editing.id}/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
    }

    setSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setFormError(extractApiErrorMessage(data, "No s'ha pogut desar l'usuari."));
      return;
    }

    setDialogOpen(false);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletePending(true);
    setDeleteError(null);

    const response = await fetch(`/api/users/${deleting.id}`, { method: "DELETE" });
    setDeletePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setDeleteError(extractApiErrorMessage(data, "No s'ha pogut esborrar l'usuari."));
      return;
    }

    setDeleting(null);
    router.refresh();
  }

  function openImport() {
    setImportFile(null);
    setImportMode("google");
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
    formData.append("mode", importMode);

    const response = await fetch("/api/admin/users/import", {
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

  async function confirmBulkDelete() {
    if (selectedIds.size === 0) return;
    setBulkDeletePending(true);
    setBulkDeleteError(null);

    const response = await fetch("/api/admin/users/bulk-delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds: [...selectedIds] }),
    });

    setBulkDeletePending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setBulkDeleteError(extractApiErrorMessage(data, "No s'ha pogut esborrar els usuaris."));
      return;
    }

    const result: BulkDeleteUsersResult = await response.json();
    setBulkDeleteResult(result);
    setBulkDeleteConfirmOpen(false);
    setSelectedIds(new Set());
    router.refresh();
  }

  const columns: DataTableColumn<User>[] = [
    {
      key: "name",
      header: "Nom",
      render: (u) => `${u.firstName} ${u.lastName}`,
      sortable: true,
    },
    { key: "email", header: "Email", render: (u) => u.email, sortable: true },
    {
      key: "codiDocent",
      header: "Codi docent",
      render: (u) => u.codiDocent ?? "—",
      hideBelow: "lg",
      sortable: true,
    },
    {
      key: "role",
      header: "Rol",
      render: (u) => (u.isAdmin ? "Administrador" : "Usuari"),
      hideBelow: "md",
      sortable: true,
    },
    {
      key: "login",
      header: "Accés",
      render: (u) => u.loginMethod,
      hideBelow: "md",
      sortable: true,
    },
  ];

  return (
    <>
      {selectedIds.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-radius-lg border border-border p-3">
          <span className="text-sm">
            Amb els usuaris seleccionats… ({selectedIds.size})
          </span>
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

      {bulkDeleteResult && (
        <div className="mb-4 rounded-radius-lg border border-success bg-success/10 p-4 text-sm">
          <p className="text-base font-medium text-success">
            S&apos;han esborrat {bulkDeleteResult.deleted} usuaris.
          </p>
          {bulkDeleteResult.skipped.length > 0 && (
            <ul className="mt-2 list-inside list-disc text-foreground">
              {bulkDeleteResult.skipped.map((s) => (
                <li key={s.userId}>
                  {users.find((u) => u.id === s.userId)?.email ?? s.userId}:{" "}
                  {BULK_DELETE_SKIP_REASON_LABEL[s.reason]}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <DataTable
        rows={users}
        columns={columns}
        rowKey={(u) => u.id}
        searchPlaceholder="Cerca usuaris…"
        emptyMessage="No hi ha usuaris."
        selection={{ selectedKeys: selectedIds, onSelectedKeysChange: setSelectedIds }}
        toolbar={
          <div className="flex gap-2">
            <Button variant="outline" onClick={openImport}>
              <Upload className="size-4" />
              Importa des d&apos;ieduca
            </Button>
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              Nou usuari
            </Button>
          </div>
        }
        renderActions={(u) => (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => openEdit(u)}
              aria-label="Editar usuari"
              title="Editar"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setDeleting(u);
                setDeleteError(null);
              }}
              aria-label="Esborrar usuari"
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
        title={editing ? "Editar usuari" : "Nou usuari"}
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
            <FieldLabel required>Email</FieldLabel>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Codi docent (opcional)
            <Input
              value={form.codiDocent}
              onChange={(e) => setForm({ ...form, codiDocent: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Mètode d&apos;accés
            <select
              value={form.loginMethod}
              onChange={(e) => setForm({ ...form, loginMethod: e.target.value as LoginMethod })}
              className="h-control-md rounded-radius border border-border bg-surface px-3 text-sm"
            >
              <option value="local">Local (contrasenya)</option>
              <option value="google">Google</option>
            </select>
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            Administrador
            <Switch
              checked={form.isAdmin}
              onCheckedChange={(v) => setForm({ ...form, isAdmin: v })}
            />
          </label>
          {form.loginMethod === "local" && (
            <label className="flex flex-col gap-1 text-sm">
              <FieldLabel required={!editing}>
                {editing ? "Nova contrasenya (deixa-ho buit per no canviar-la)" : "Contrasenya inicial"}
              </FieldLabel>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required={!editing}
              />
            </label>
          )}

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel·lar
            </Button>
            <Button type="submit" disabled={saving}>
              {editing ? "Desar canvis" : "Crear usuari"}
            </Button>
          </div>
        </form>
      </EditDialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Esborrar usuari"
        description={
          deleting ? `Segur que vols esborrar ${deleting.firstName} ${deleting.lastName}?` : undefined
        }
        error={deleteError}
        pending={deletePending}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        onOpenChange={(open) => {
          if (!bulkDeletePending) {
            setBulkDeleteConfirmOpen(open);
            if (!open) setBulkDeleteError(null);
          }
        }}
        title="Esborrar els usuaris seleccionats"
        description={`S'esborraran ${selectedIds.size} usuaris. Els tutors d'un grup i el teu propi compte queden exclosos i no s'esborraran.`}
        confirmLabel={bulkDeletePending ? "Esborrant…" : "Esborrar"}
        error={bulkDeleteError}
        pending={bulkDeletePending}
        onConfirm={confirmBulkDelete}
      />

      <EditDialog
        open={importOpen}
        onOpenChange={(open) => {
          if (!importPending) setImportOpen(open);
        }}
        title="Importa des d'ieduca"
        description="Puja el CSV d'usuaris que exporta ieduca (o el mateix fitxer filtrat des de Google Sheets)."
      >
        <form onSubmit={handleImport} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            Fitxer CSV
            <Input
              type="file"
              accept=".csv"
              onChange={(e) => {
                setImportFile(e.target.files?.[0] ?? null);
                setImportError(null);
                setImportSummary(null);
              }}
              required
            />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            Mode d&apos;importació
            <select
              value={importMode}
              onChange={(e) => setImportMode(e.target.value as ImportMode)}
              className="h-control-md rounded-radius border border-border bg-surface px-3 text-sm"
            >
              <option value="google">Importa com a usuaris de Google</option>
              <option value="local">Importa com a usuaris locals</option>
            </select>
          </label>

          {importPending && (
            <p className="text-sm text-muted-foreground">
              Important… això pot trigar una estona amb fitxers grans, no tanquis aquesta finestra.
            </p>
          )}

          {importError && <p className="text-sm text-destructive">{importError}</p>}
          {importSummary && (
            <div className="rounded-radius-lg border border-success bg-success/10 p-4 text-sm">
              <p className="text-base font-medium text-success">
                Importació completada: {importSummary.created} usuaris creats.
              </p>
              {importSummary.skipped.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-foreground">
                  {importSummary.skipped.map((s) => (
                    <li key={s.reason}>
                      {s.count} omesos: {SKIP_REASON_LABEL[s.reason]}
                    </li>
                  ))}
                </ul>
              )}
              {importSummary.encodingWarning && (
                <p className="mt-2 font-medium text-destructive">
                  Avís: sembla que el fitxer conté text amb problemes de codificació.
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={importPending}
              onClick={() => setImportOpen(false)}
            >
              Tancar
            </Button>
            <Button type="submit" disabled={importPending || !importFile}>
              {importPending ? "Important…" : "Importa"}
            </Button>
          </div>
        </form>
      </EditDialog>
    </>
  );
}
