/**
 * Named access profiles offered in the admin UI (Lectura / Edición / Admin).
 *
 * These are presets applied onto a user — they set role plus optional module/
 * permission overrides. They are not a separate DB table yet; see ODD
 * admin-profiles-module T3 for editable stored profiles.
 *
 * Rules:
 * - Admin maps to role ADMIN (full access; overrides ignored by the policy).
 * - Edición maps to STAFF with inherited defaults (null/null) — same as today.
 * - Lectura maps to STAFF with every toggleable module on and zero write perms.
 * - Administration module is never granted through a STAFF profile.
 */

import {
  ALL_PERMISSIONS,
  TOGGLEABLE_MODULES,
  type AccessModuleId,
  type AccessPermission,
} from "./policy";

export type AccessProfileId = "lectura" | "edicion" | "admin";

export type AccessProfileDefinition = {
  id: AccessProfileId;
  label: string;
  description: string;
  role: "STAFF" | "ADMIN";
  /**
   * `null` means inherit the role defaults. An array is an explicit override
   * (empty array = no write permissions / no extra modules).
   */
  modules: AccessModuleId[] | null;
  permissions: AccessPermission[] | null;
};

export const ACCESS_PROFILES: readonly AccessProfileDefinition[] = [
  {
    id: "lectura",
    label: "Lectura",
    description: "Ve pacientes, operaciones y caja, sin poder editar ni exportar.",
    role: "STAFF",
    modules: [...TOGGLEABLE_MODULES],
    permissions: [],
  },
  {
    id: "edicion",
    label: "Edición",
    description: "Staff operativo con escritura en pacientes, mediciones, operaciones y caja.",
    role: "STAFF",
    modules: null,
    permissions: null,
  },
  {
    id: "admin",
    label: "Admin",
    description: "Acceso total, incluyendo usuarios y auditoría.",
    role: "ADMIN",
    modules: null,
    permissions: null,
  },
] as const;

export function findAccessProfile(id: string): AccessProfileDefinition | null {
  return ACCESS_PROFILES.find((profile) => profile.id === id) ?? null;
}

/** Values to apply when the admin picks a named profile in create/edit. */
export function applyAccessProfile(id: AccessProfileId): {
  role: "STAFF" | "ADMIN";
  modules: AccessModuleId[] | null;
  permissions: AccessPermission[] | null;
} {
  const profile = findAccessProfile(id);
  if (!profile) {
    throw new Error(`Unknown access profile: ${id}`);
  }
  return {
    role: profile.role,
    modules: profile.modules === null ? null : [...profile.modules],
    permissions: profile.permissions === null ? null : [...profile.permissions],
  };
}

/** True when a STAFF override matches the Lectura preset (all modules, no writes). */
export function matchesLecturaPreset(
  modules: unknown,
  permissions: unknown,
): boolean {
  if (!Array.isArray(modules) || !Array.isArray(permissions)) return false;
  if (permissions.length !== 0) return false;
  if (modules.length !== TOGGLEABLE_MODULES.length) return false;
  return TOGGLEABLE_MODULES.every((id) => modules.includes(id));
}

/**
 * True for the Edición preset: either inherited null/null (legacy) or an explicit
 * list that grants every toggleable module and every write permission.
 */
export function matchesEdicionPreset(modules: unknown, permissions: unknown): boolean {
  if ((modules === null || modules === undefined) && (permissions === null || permissions === undefined)) {
    return true;
  }
  if (!Array.isArray(modules) || !Array.isArray(permissions)) return false;
  if (modules.length !== TOGGLEABLE_MODULES.length) return false;
  if (permissions.length !== ALL_PERMISSIONS.length) return false;
  return (
    TOGGLEABLE_MODULES.every((id) => modules.includes(id)) &&
    ALL_PERMISSIONS.every((permission) => permissions.includes(permission))
  );
}

export function suggestAccessProfileId(input: {
  role: string;
  modules: unknown;
  permissions: unknown;
}): AccessProfileId | null {
  if (input.role === "ADMIN") return "admin";
  if (input.role !== "STAFF") return null;
  if (matchesEdicionPreset(input.modules, input.permissions)) return "edicion";
  if (matchesLecturaPreset(input.modules, input.permissions)) return "lectura";
  return null;
}

/** Exported for tests that assert Edición still grants every write permission. */
export const EDICION_PERMISSION_COUNT = ALL_PERMISSIONS.length;
