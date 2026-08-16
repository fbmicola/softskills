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
import { Switch } from "@/components/ui/switch";
import { extractApiErrorMessage } from "@/lib/api-error";
import type { LoginMethod, User } from "@/server/modules/users/users.types";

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
      <DataTable
        rows={users}
        columns={columns}
        rowKey={(u) => u.id}
        searchPlaceholder="Cerca usuaris…"
        emptyMessage="No hi ha usuaris."
        toolbar={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Nou usuari
          </Button>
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
    </>
  );
}
