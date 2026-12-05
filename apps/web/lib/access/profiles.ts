/**
 * Named access profiles offered in the admin UI (Consulta / Edición / Admin).
 *
 * These are presets that pre-fill the module/permission checkboxes. What is
 * checked is what gets saved and granted — nothing more.
 *
 * Rules:
 * - Admin maps to role ADMIN (full control; overrides ignored by the policy).
 * - Edición maps to STAFF with every toggleable module and every write permission.
 * - Consulta maps to STAFF with every toggleable module and zero write perms.
 * - Administration module is never granted through a STAFF profile.
 */

import {
  ALL_PERMISSIONS,
  TOGGLEABLE_MODULES,
  type AccessModuleId,
  type AccessPermission,
} from "./policy";

export type AccessProfileId = "consulta" | "edicion" | "admin";

export type AccessProfileDefinition = {
  id: AccessProfileId;
  label: string;
  description: string;
  role: "STAFF" | "ADMIN";
  /**
   * `null` means inherit the role defaults (legacy Edición). An array is an
   * explicit override (empty array = no write permissions).
   */
  modules: AccessModuleId[] | null;
  permissions: AccessPermission[] | null;
};

export const ACCESS_PROFILES: readonly AccessProfileDefinition[] = [
  {
    id: "consulta",
    label: "Consulta",
    description: "Ve pacientes, operaciones y caja. Sin editar ni exportar.",
    role: "STAFF",
    modules: [...TOGGLEABLE_MODULES],
    permissions: [],
  },
  {
    id: "edicion",
    label: "Edición",
    description: "Opera con escritura en pacientes, mediciones, operaciones y caja.",
    role: "STAFF",
    modules: [...TOGGLEABLE_MODULES],
    permissions: [...ALL_PERMISSIONS],
  },
  {
    id: "admin",
    label: "Admin",
    description: "Control total: usuarios, auditoría y todos los módulos.",
    role: "ADMIN",
    modules: null,
    permissions: null,
  },
] as const;

export function findAccessProfile(id: string): AccessProfileDefinition | null {
  // Accept the previous "lectura" id so old forms/bookmarks still resolve.
  const normalized = id === "lectura" ? "consulta" : id;
  return ACCESS_PROFILES.find((profile) => profile.id === normalized) ?? null;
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

/** True when a STAFF override matches the Consulta preset (all modules, no writes). */
export function matchesConsultaPreset(
  modules: unknown,
  permissions: unknown,
): boolean {
  if (!Array.isArray(modules) || !Array.isArray(permissions)) return false;
  if (permissions.length !== 0) return false;
  if (modules.length !== TOGGLEABLE_MODULES.length) return false;
  return TOGGLEABLE_MODULES.every((id) => modules.includes(id));
}

/** @deprecated Use matchesConsultaPreset */
export const matchesLecturaPreset = matchesConsultaPreset;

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
  if (matchesConsultaPreset(input.modules, input.permissions)) return "consulta";
  return null;
}

/** Exported for tests that assert Edición still grants every write permission. */
export const EDICION_PERMISSION_COUNT = ALL_PERMISSIONS.length;
