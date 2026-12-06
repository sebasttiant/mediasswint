"use client";

import { useActionState, useState } from "react";
import { Pencil, Search, UserPlus, Users as UsersIcon } from "lucide-react";

import { Avatar } from "../../_components/dashboard/avatar";
import { Badge } from "../../_components/ui/badge";
import { Button } from "../../_components/ui/button";
import { Card, CardBody, CardHeader } from "../../_components/ui/card";
import { DataTable, type DataTableColumn } from "../../_components/dashboard/data-table";
import { AdminDrawer } from "../../_components/ui/admin-drawer";

import { createUserAction } from "./new/actions";
import { CREATE_USER_SUBMIT_CLASS, CreateUserFields } from "./new/create-user-fields";
import { INITIAL_CREATE_USER_STATE } from "./new/create-user-state";
import { EditUserModal } from "./edit-user-modal";
import {
  profileBadgeVariant,
  profileLabelForRow,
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

const CREATE_FORM_ID = "create-user-form";

function CreateUserDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(createUserAction, INITIAL_CREATE_USER_STATE);

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Nuevo usuario"
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={CREATE_FORM_ID}
            disabled={isPending}
            className={CREATE_USER_SUBMIT_CLASS}
          >
            {isPending ? "Creando…" : "Crear usuario"}
          </button>
        </>
      }
    >
      <form id={CREATE_FORM_ID} action={formAction} aria-label="Crear usuario">
        <CreateUserFields state={state} isPending={isPending} showSubmit={false} />
      </form>
    </AdminDrawer>
  );
}

export function UsersClient({ viewModel, total, query, currentUserId }: UsersClientProps) {
  const [createOpen, setCreateOpen] = useState(false);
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
            <p className="truncate text-sm text-slate-400">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "profile",
      header: "Perfil",
      render: (row) => (
        <Badge variant={profileBadgeVariant(row)}>{profileLabelForRow(row)}</Badge>
      ),
    },
    {
      key: "status",
      header: "Estado",
      render: (row) => (
        <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-600">
          <span
            className={`h-2 w-2 rounded-full ${row.isActive ? "bg-emerald-500" : "bg-slate-300"}`}
            aria-hidden="true"
          />
          <Badge variant={statusBadgeVariant(row.isActive)}>{row.statusLabel}</Badge>
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <button
          type="button"
          onClick={() => setEditingUser(row)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <Pencil size={14} aria-hidden="true" />
          Editar
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form method="get" role="search" className="relative w-full sm:max-w-xs">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="users-search" className="sr-only">
            Buscar
          </label>
          <input
            id="users-search"
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Buscar…"
            className="h-11 w-full rounded-full border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 shadow-sm outline-none transition focus:border-brand/40 focus:ring-2 focus:ring-brand/10"
          />
        </form>
        <Button
          variant="primary"
          size="md"
          onClick={() => setCreateOpen(true)}
          className="w-full sm:w-auto"
        >
          <UserPlus size={16} aria-hidden="true" />
          Nuevo
        </Button>
      </div>

      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <UsersIcon size={16} aria-hidden="true" />
              </span>
              <span>
                Usuarios
                <span className="ml-2 text-sm font-medium text-slate-400">{total}</span>
              </span>
            </span>
          }
        />
        <CardBody>
          <DataTable
            columns={columns}
            rows={rows}
            getKey={(row) => row.id}
            emptyMessage={viewModel.kind === "empty" ? viewModel.message : "Sin usuarios."}
          />
        </CardBody>
      </Card>

      <CreateUserDrawer open={createOpen} onClose={() => setCreateOpen(false)} />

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
