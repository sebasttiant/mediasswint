import { createElement, type ReactElement, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ClipboardList, ScrollText, UserCog, UsersRound } from "lucide-react";

import type { AuditLogRow } from "@/lib/audit-log";
import { formatClinicDateTime } from "@/lib/datetime";
import type { UserRole } from "@/lib/auth-edge";

import { AppShell } from "../_components/app-shell/app-shell";
import type { BadgeVariant } from "../_components/ui/badge";

import { AdminDashboard } from "./admin-dashboard";
import { auditActionBadgeVariant, buildAuditListViewModel } from "./audit-log/audit-log-view";

export type AdminViewUser = { fullName: string | null };

export type AdminDestinationKey = "patients" | "operations" | "users" | "audit-log";

export type AdminDestination = {
  key: AdminDestinationKey;
  label: string;
  href: string;
  description: string;
  icon: LucideIcon;
};

export const ADMIN_DESTINATIONS: readonly AdminDestination[] = [
  {
    key: "users",
    label: "Usuarios",
    href: "/admin/users",
    description: "Alta, roles y estado de las cuentas.",
    icon: UserCog,
  },
  {
    key: "audit-log",
    label: "Auditoría",
    href: "/admin/audit-log",
    description: "Historial de acciones administrativas.",
    icon: ScrollText,
  },
  {
    key: "patients",
    label: "Pacientes",
    href: "/patients",
    description: "Alta, búsqueda y ficha clínica.",
    icon: UsersRound,
  },
  {
    key: "operations",
    label: "Operaciones",
    href: "/operations",
    description: "Presupuestos, producción y entregas.",
    icon: ClipboardList,
  },
] as const;

/** Same ceiling `listUsers` enforces; counts at the ceiling are shown as "N+". */
export const ADMIN_OVERVIEW_USERS_LIMIT = 100;
export const ADMIN_OVERVIEW_ACTIVITY_LIMIT = 6;

export type AdminRecentActivity = {
  id: string;
  actor: string;
  actionLabel: string;
  actionVariant: BadgeVariant;
  entityLabel: string;
  when: string;
};

export type AdminOverview = {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  adminUsers: number;
  staffUsers: number;
  /** True when the user list hit the query ceiling, so the counts are a lower bound. */
  usersCapped: boolean;
  auditTotal: number;
  recent: AdminRecentActivity[];
};

type OverviewUser = { role: UserRole; isActive: boolean };

/** Pure: turns the already-loaded users and audit page into what the panel shows. */
export function buildAdminOverview(
  users: readonly OverviewUser[],
  audit: { rows: AuditLogRow[]; total: number },
): AdminOverview {
  const activeUsers = users.filter((user) => user.isActive).length;
  const adminUsers = users.filter((user) => user.role === "ADMIN").length;
  const listed = buildAuditListViewModel(audit.rows);

  return {
    totalUsers: users.length,
    activeUsers,
    inactiveUsers: users.length - activeUsers,
    adminUsers,
    staffUsers: users.length - adminUsers,
    usersCapped: users.length >= ADMIN_OVERVIEW_USERS_LIMIT,
    auditTotal: audit.total,
    recent:
      listed.kind === "list"
        ? listed.rows.slice(0, ADMIN_OVERVIEW_ACTIVITY_LIMIT).map((row) => ({
            id: row.id,
            actor: row.actorLabel,
            actionLabel: row.actionLabel,
            actionVariant: auditActionBadgeVariant(row.actionLabel),
            entityLabel: row.entityLabel,
            when: formatClinicDateTime(row.createdAt),
          }))
        : [],
  };
}

export type RenderAdminViewArgs = {
  user: AdminViewUser;
  role?: UserRole;
  actions?: ReactNode;
  /** undefined = not requested, null = could not be loaded (the panel says so). */
  overview?: AdminOverview | null;
};

export function renderAdminView({ user, role, actions, overview }: RenderAdminViewArgs): ReactElement {
  // eslint-disable-next-line react/no-children-prop -- AppShellProps.children is required, so createElement needs it in props
  return createElement(AppShell, {
    actions,
    role,
    currentPath: "/admin",
    description: "Operativa central: usuarios, auditoría, pacientes y operaciones.",
    headerVariant: "band",
    kicker: "MEDIASSWINT · Administración",
    title: "Administración",
    userLabel: user.fullName ? `Bienvenido, ${user.fullName}` : "Bienvenido",
    children: createElement(AdminDashboard, { destinations: ADMIN_DESTINATIONS, overview }),
  });
}
