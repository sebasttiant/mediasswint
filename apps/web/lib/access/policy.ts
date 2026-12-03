/**
 * Per-user access policy: which modules a user sees and which actions they may perform.
 *
 * Pure and framework-free so the same rules run in route handlers, server pages,
 * and the user administration UI. Mirrors ZeroDesk's model: a profile (role) gives
 * defaults; an administrator may store an explicit per-user list that replaces them;
 * `null` means "inherit the profile".
 */

export const ACCESS_MODULES = {
  DASHBOARD: "dashboard",
  HELP: "help",
  PATIENTS: "patients",
  OPERATIONS: "operations",
  FINANCE: "finance",
  ADMIN: "admin",
} as const;

export type AccessModuleId = (typeof ACCESS_MODULES)[keyof typeof ACCESS_MODULES];

export const ACCESS_PERMISSIONS = {
  PATIENTS_WRITE: "patients.write",
  MEASUREMENTS_WRITE: "measurements.write",
  OPERATIONS_WRITE: "operations.write",
  FINANCE_WRITE: "finance.write",
  FINANCE_EXPORT: "finance.export",
} as const;

export type AccessPermission = (typeof ACCESS_PERMISSIONS)[keyof typeof ACCESS_PERMISSIONS];

/** Modules every user keeps; they cannot be turned off. */
export const ALWAYS_ON_MODULES: readonly AccessModuleId[] = [ACCESS_MODULES.DASHBOARD, ACCESS_MODULES.HELP];

/** Modules an administrator can grant or withhold per user. */
export const TOGGLEABLE_MODULES: readonly AccessModuleId[] = [
  ACCESS_MODULES.PATIENTS,
  ACCESS_MODULES.OPERATIONS,
  ACCESS_MODULES.FINANCE,
];

/** Administration is never delegable: only the administrator profile receives it. */
const ADMIN_ONLY_MODULES: readonly AccessModuleId[] = [ACCESS_MODULES.ADMIN];

export const ALL_PERMISSIONS: readonly AccessPermission[] = Object.values(ACCESS_PERMISSIONS);

/** Which module each permission belongs to; a permission is void when its module is off. */
export const PERMISSION_MODULE: Record<AccessPermission, AccessModuleId> = {
  [ACCESS_PERMISSIONS.PATIENTS_WRITE]: ACCESS_MODULES.PATIENTS,
  [ACCESS_PERMISSIONS.MEASUREMENTS_WRITE]: ACCESS_MODULES.PATIENTS,
  [ACCESS_PERMISSIONS.OPERATIONS_WRITE]: ACCESS_MODULES.OPERATIONS,
  [ACCESS_PERMISSIONS.FINANCE_WRITE]: ACCESS_MODULES.FINANCE,
  [ACCESS_PERMISSIONS.FINANCE_EXPORT]: ACCESS_MODULES.FINANCE,
};

export const MODULE_LABELS: Record<AccessModuleId, string> = {
  dashboard: "Dashboard",
  help: "Ayuda",
  patients: "Pacientes y mediciones",
  operations: "Operaciones",
  finance: "Caja y finanzas",
  admin: "Administración",
};

export const PERMISSION_LABELS: Record<AccessPermission, string> = {
  [ACCESS_PERMISSIONS.PATIENTS_WRITE]: "Crear y editar pacientes",
  [ACCESS_PERMISSIONS.MEASUREMENTS_WRITE]: "Registrar y finalizar mediciones",
  [ACCESS_PERMISSIONS.OPERATIONS_WRITE]: "Crear operaciones, abonos y estados",
  [ACCESS_PERMISSIONS.FINANCE_WRITE]: "Registrar egresos y cierre de caja",
  [ACCESS_PERMISSIONS.FINANCE_EXPORT]: "Exportar caja (Excel y PDF)",
};

export type EffectiveAccess = {
  readonly modules: readonly AccessModuleId[];
  readonly permissions: readonly AccessPermission[];
};

/**
 * Resolves the effective access for a stored profile and optional per-user lists.
 *
 * - Administrator: always full access; stored overrides are ignored.
 * - Staff: `null` inherits every toggleable module and permission; an explicit list is used as-is.
 * - A stored value that is not a list (corrupt data) grants nothing, never everything.
 * - Administration is never granted to staff, whatever is stored.
 */
export function resolveEffectiveAccess(
  role: string,
  modules: unknown,
  permissions: unknown,
): EffectiveAccess {
  if (role === "ADMIN") {
    return {
      modules: [...ALWAYS_ON_MODULES, ...TOGGLEABLE_MODULES, ...ADMIN_ONLY_MODULES],
      permissions: [...ALL_PERMISSIONS],
    };
  }

  const grantedToggleable: AccessModuleId[] =
    modules === null || modules === undefined
      ? [...TOGGLEABLE_MODULES]
      : Array.isArray(modules)
        ? TOGGLEABLE_MODULES.filter((id) => modules.includes(id))
        : [];

  const grantedModules: AccessModuleId[] = [...ALWAYS_ON_MODULES, ...grantedToggleable];

  const basePermissions: readonly AccessPermission[] =
    permissions === null || permissions === undefined
      ? ALL_PERMISSIONS
      : Array.isArray(permissions)
        ? ALL_PERMISSIONS.filter((permission) => permissions.includes(permission))
        : [];

  return {
    modules: grantedModules,
    permissions: basePermissions.filter((permission) => grantedModules.includes(PERMISSION_MODULE[permission])),
  };
}

export type AccessOverrideResult =
  | { ok: true; value: AccessModuleId[] | AccessPermission[] | null }
  | { ok: false; error: string };

/**
 * Validates an incoming per-user list (from the admin UI or API).
 * `null` means inherit. Unknown ids are dropped; duplicates removed.
 */
export function parseAccessOverride(
  input: unknown,
  allowed: readonly string[],
): AccessOverrideResult {
  if (input === null) {
    return { ok: true, value: null };
  }
  if (!Array.isArray(input) || input.some((entry) => typeof entry !== "string")) {
    return { ok: false, error: "must be a list of ids or null" };
  }
  const unique = [...new Set(input as string[])].filter((entry) => allowed.includes(entry));
  return { ok: true, value: unique as AccessModuleId[] | AccessPermission[] };
}

export type AccessRequirement = {
  readonly module: AccessModuleId;
  /** Required only for mutating methods. */
  readonly write?: AccessPermission;
  /** Required for every method (e.g. exporting data is a read that still needs its own permission). */
  readonly always?: AccessPermission;
};

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; reason: "module" | "permission" };

const READ_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

/** Decides one request: reads need the module; mutations also need the write permission. */
export function authorizeAccess(
  access: EffectiveAccess,
  requirement: AccessRequirement,
  method: string,
): AccessDecision {
  if (!access.modules.includes(requirement.module)) {
    return { allowed: false, reason: "module" };
  }
  if (requirement.always && !access.permissions.includes(requirement.always)) {
    return { allowed: false, reason: "permission" };
  }
  if (requirement.write && !READ_METHODS.has(method.toUpperCase())) {
    if (!access.permissions.includes(requirement.write)) {
      return { allowed: false, reason: "permission" };
    }
  }
  return { allowed: true };
}

/** Access for a loaded user; a user without a resolved object gets their profile defaults. */
export function effectiveAccessOf(user: { role?: string; access?: EffectiveAccess }): EffectiveAccess {
  return user.access ?? resolveEffectiveAccess(user.role ?? "STAFF", null, null);
}

export function hasModuleAccess(user: { role?: string; access?: EffectiveAccess }, module: AccessModuleId): boolean {
  return effectiveAccessOf(user).modules.includes(module);
}

/** True when the user has an explicit access list instead of the profile defaults (admins never do). */
export function hasCustomAccess(user: { role: string; accessModules?: unknown; accessPermissions?: unknown }): boolean {
  if (user.role === "ADMIN") return false;
  return user.accessModules != null || user.accessPermissions != null;
}
