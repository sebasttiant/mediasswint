import { createElement, type ReactElement } from "react";

import { ACCESS_PROFILES, suggestAccessProfileId } from "@/lib/access/profiles";
import type { SafeUser } from "@/lib/users";

import { AppShell } from "../../_components/app-shell/app-shell";
import type { BadgeVariant } from "../../_components/ui/badge";

import { UsersClient } from "./users-client";

export type UsersViewUser = { fullName: string | null };

export type UsersRow = {
  id: string;
  email: string;
  fullName: string | null;
  role: SafeUser["role"];
  isActive: boolean;
  statusLabel: string;
  /** Stored per-user access lists; null/undefined = inherit the role defaults. */
  accessModules?: unknown;
  accessPermissions?: unknown;
};

export type UsersListViewModel =
  | { kind: "empty"; message: string }
  | { kind: "list"; rows: UsersRow[] };

export type RenderUsersViewArgs = {
  user: UsersViewUser;
  users: SafeUser[];
  query: string;
  currentUserId: string;
};

export function buildUsersListViewModel(users: SafeUser[]): UsersListViewModel {
  if (users.length === 0) {
    return { kind: "empty", message: "Sin usuarios." };
  }

  return {
    kind: "list",
    rows: users.map((user) => ({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      statusLabel: user.isActive ? "Activo" : "Inactivo",
      accessModules: user.accessModules,
      accessPermissions: user.accessPermissions,
    })),
  };
}

export function roleBadgeVariant(role: SafeUser["role"]): BadgeVariant {
  return role === "ADMIN" ? "brand" : "neutral";
}

export function profileLabelForRow(row: Pick<UsersRow, "role" | "accessModules" | "accessPermissions">): string {
  const id = suggestAccessProfileId({
    role: row.role,
    modules: row.accessModules,
    permissions: row.accessPermissions,
  });
  if (!id) return "Personalizado";
  return ACCESS_PROFILES.find((profile) => profile.id === id)?.label ?? "Personalizado";
}

export function profileBadgeVariant(
  row: Pick<UsersRow, "role" | "accessModules" | "accessPermissions">,
): BadgeVariant {
  const id = suggestAccessProfileId({
    role: row.role,
    modules: row.accessModules,
    permissions: row.accessPermissions,
  });
  if (id === "admin") return "brand";
  if (id === "consulta") return "info";
  if (id === "edicion") return "success";
  return "neutral";
}

export function statusBadgeVariant(isActive: boolean): BadgeVariant {
  return isActive ? "success" : "danger";
}

export function renderUsersView({
  user,
  users,
  query,
  currentUserId,
}: RenderUsersViewArgs): ReactElement {
  // eslint-disable-next-line react/no-children-prop -- AppShellProps.children is required, so createElement needs it in props
  return createElement(AppShell, {
    role: "ADMIN",
    currentPath: "/admin/users",
    description: "Cuentas y perfiles",
    kicker: "MEDIASSWINT · Administración",
    headerVariant: "band",
    title: "Usuarios",
    userLabel: user.fullName ? `Bienvenido, ${user.fullName}` : "Bienvenido",
    children: createElement(UsersClient, {
      viewModel: buildUsersListViewModel(users),
      total: users.length,
      query,
      currentUserId,
    }),
  });
}
