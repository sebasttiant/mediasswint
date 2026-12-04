import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactElement } from "react";

import { getSessionCookieName, requireActiveUserFromRequest, type UserRole } from "@/lib/auth";
import { listAuditLog, type AuditLogPage, type ListAuditFilters } from "@/lib/audit-log";
import { listUsers } from "@/lib/users";
import type { ListUsersQuery } from "@/lib/users-input";

import { LogoutButton } from "../_components/logout-button";

import { resolveAdminAccess } from "./admin-access";
import {
  ADMIN_OVERVIEW_ACTIVITY_LIMIT,
  ADMIN_OVERVIEW_USERS_LIMIT,
  buildAdminOverview,
  renderAdminView,
  type AdminOverview,
  type AdminViewUser,
} from "./admin-view";

export type AdminAuthUser = {
  id: string;
  role: UserRole;
  fullName: string | null;
};

type ListUsersResult = Awaited<ReturnType<typeof listUsers>>;

export type AdminPageDeps = {
  readUser?: () => Promise<AdminAuthUser | null>;
  listUsersFn?: (query: ListUsersQuery) => Promise<ListUsersResult>;
  listAuditLogFn?: (filters: ListAuditFilters) => Promise<AuditLogPage>;
};

function requestFromSessionCookie(sessionCookie: string | undefined) {
  return new Request("http://localhost/admin", {
    headers: sessionCookie
      ? { cookie: `${getSessionCookieName()}=${encodeURIComponent(sessionCookie)}` }
      : undefined,
  });
}

async function defaultReadUser(): Promise<AdminAuthUser | null> {
  const sessionCookie = (await cookies()).get(getSessionCookieName())?.value;
  return requireActiveUserFromRequest(requestFromSessionCookie(sessionCookie));
}

/** The panel must never fail because its summary did: any error degrades to `null`. */
async function loadOverview(deps: AdminPageDeps): Promise<AdminOverview | null> {
  const listUsersFn = deps.listUsersFn ?? listUsers;
  const listAuditLogFn = deps.listAuditLogFn ?? listAuditLog;

  try {
    const [users, audit] = await Promise.all([
      listUsersFn({ q: null, limit: ADMIN_OVERVIEW_USERS_LIMIT }),
      listAuditLogFn({ limit: ADMIN_OVERVIEW_ACTIVITY_LIMIT }),
    ]);
    if (!users.ok) return null;
    return buildAdminOverview(users.value, audit);
  } catch (error) {
    console.error("[admin:overview]", error);
    return null;
  }
}

export async function AdminPage(deps: AdminPageDeps = {}): Promise<ReactElement> {
  const readUser = deps.readUser ?? defaultReadUser;
  const user = await readUser();
  const access = resolveAdminAccess(user);

  if (!access.allowed) {
    redirect(access.redirectTo);
  }

  const viewUser: AdminViewUser = { fullName: user?.fullName ?? null };

  const overview = await loadOverview(deps);

  return renderAdminView({ user: viewUser, role: user?.role, actions: <LogoutButton />, overview });
}

export default AdminPage;
