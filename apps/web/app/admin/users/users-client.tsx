"use client";

import { useActionState, useState } from "react";
import { Pencil, Search, UserPlus, Users as UsersIcon, X } from "lucide-react";

import { Avatar } from "../../_components/dashboard/avatar";
import { Badge } from "../../_components/ui/badge";
import { Button } from "../../_components/ui/button";
import { Card, CardBody, CardHeader } from "../../_components/ui/card";
import { DataTable, type DataTableColumn } from "../../_components/dashboard/data-table";

import { createUserAction } from "./new/actions";
import { CreateUserFields } from "./new/create-user-fields";
import { INITIAL_CREATE_USER_STATE } from "./new/create-user-state";
import { EditUserModal } from "./edit-user-modal";
import { hasCustomAccess } from "@/lib/access/policy";

import {
  roleBadgeVariant,
  statusBadgeVariant,
  type UsersListViewModel,
  type UsersRow,
} from "./users-view";

type UsersClientProps = {
  viewModel: UsersListViewModel;
  total: number;
  query: string;
  currentUserId: string;
};

function InvitePanel({ onClose }: { onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(createUserAction, INITIAL_CREATE_USER_STATE);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <UserPlus size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Invitar usuario</h2>
            <p className="text-sm text-slate-500">Perfil, datos y acceso en un solo lugar.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar invitación"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <form action={formAction} aria-label="Crear usuario" className="px-5 py-5 sm:px-6">
        <CreateUserFields state={state} isPending={isPending} />
      </form>
    </section>
  );
}

/**
 * Users console: directory table + inline invite panel + side drawer for edit.
 */
export function UsersClient({ viewModel, total, query, currentUserId }: UsersClientProps) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UsersRow | null>(null);

  const rows = viewModel.kind === "list" ? viewModel.rows : [];

  const columns: DataTableColumn<UsersRow>[] = [
    {
      key: "user",
      header: "Usuario",
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.fullName ?? row.email} />
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-semibold text-slate-800">
              <span className="truncate">{row.fullName ?? "Sin nombre"}</span>
              {row.id === currentUserId ? <Badge variant="info">Vos</Badge> : null}
            </p>
            <p className="truncate text-xs text-slate-400">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Acceso",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={roleBadgeVariant(row.role)}>
            {row.role === "ADMIN" ? "Admin" : "Staff"}
          </Badge>
          {hasCustomAccess(row) ? <Badge variant="info">Personalizado</Badge> : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Estado",
      render: (row) => (
        <Badge variant={statusBadgeVariant(row.isActive)}>{row.statusLabel}</Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setEditingUser(row)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <Pencil size={14} aria-hidden="true" />
            Editar
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="text-sm font-medium text-slate-600">
          <span className="font-bold text-slate-900">{total}</span>{" "}
          {total === 1 ? "cuenta" : "cuentas"} · invitá y asigná el acceso desde acá
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <form method="get" role="search" className="relative w-full sm:w-auto">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="users-search" className="sr-only">
              Buscar por email o nombre
            </label>
            <input
              id="users-search"
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Buscar…"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all focus:border-brand/40 focus:bg-white focus:ring-2 focus:ring-brand/10 sm:w-56"
            />
          </form>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setInviteOpen((open) => !open)}
            className="h-10 w-full sm:w-auto"
            aria-expanded={inviteOpen}
          >
            <UserPlus size={15} aria-hidden="true" />
            {inviteOpen ? "Cerrar" : "Invitar"}
          </Button>
        </div>
      </div>

      {inviteOpen ? <InvitePanel onClose={() => setInviteOpen(false)} /> : null}

      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <UsersIcon size={18} className="text-brand" aria-hidden="true" />
              Directorio
            </span>
          }
        />
        <CardBody>
          <DataTable
            columns={columns}
            rows={rows}
            getKey={(row) => row.id}
            emptyMessage={
              viewModel.kind === "empty" ? viewModel.message : "Sin usuarios para mostrar."
            }
          />
        </CardBody>
      </Card>

      <EditUserModal
        key={editingUser?.id ?? "none"}
        user={editingUser}
        isCurrentUser={editingUser?.id === currentUserId}
        onClose={() => setEditingUser(null)}
      />
    </div>
  );
}

export default UsersClient;
