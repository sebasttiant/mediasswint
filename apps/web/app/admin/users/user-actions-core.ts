import type { UserRole } from "@/lib/auth-edge";
import {
  ALL_PERMISSIONS,
  TOGGLEABLE_MODULES,
  parseAccessOverride,
} from "@/lib/access/policy";
import { applyAccessProfile, findAccessProfile } from "@/lib/access/profiles";
import type { SafeUser, UpdateAccessResult, UserAccessUpdate } from "@/lib/users";
import {
  parseUpdateUserFullNameInput,
  parseUpdateUserPasswordInput,
  type UpdateUserFullNameInput,
  type UpdateUserPasswordInput,
} from "@/lib/users-input";

import { resolveAdminAccess } from "../admin-access";

export type UserActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export const INITIAL_USER_ACTION_STATE: UserActionState = { status: "idle" };

export type ActionActor = { id: string; role: UserRole } | null;

export type MutationResult =
  | { ok: true; value: SafeUser }
  | { ok: false; error: "CONFLICT" | "NOT_FOUND" | "UNKNOWN" };

export type UpdateAccessFn = (
  id: string,
  input: UserAccessUpdate,
  actorUserId: string,
) => Promise<UpdateAccessResult>;

export type UpdateRoleFn = (
  id: string,
  role: UserRole,
  actorUserId: string,
) => Promise<MutationResult>;

export type SetActiveFn = (
  id: string,
  isActive: boolean,
  actorUserId: string,
) => Promise<MutationResult>;

export type UpdateFullNameFn = (
  id: string,
  input: UpdateUserFullNameInput,
  actorUserId: string,
) => Promise<MutationResult>;

export type UpdatePasswordFn = (
  id: string,
  input: UpdateUserPasswordInput,
  actorUserId: string,
) => Promise<MutationResult>;

function isUserRole(value: string): value is UserRole {
  return value === "ADMIN" || value === "STAFF";
}

function mapMutationError(error: "CONFLICT" | "NOT_FOUND" | "UNKNOWN" | "NOT_EDITABLE"): string {
  if (error === "NOT_EDITABLE") {
    return "Los administradores tienen acceso completo y no se pueden restringir.";
  }
  if (error === "CONFLICT") {
    return "No podés dejar al sistema sin un administrador activo.";
  }
  if (error === "NOT_FOUND") {
    return "El usuario ya no existe.";
  }
  return "No se pudo completar la acción. Intentá de nuevo.";
}

/**
 * Security boundary for the role-change Server Action. A Server Action is its
 * own POST endpoint, so authorization is re-checked here before any mutation —
 * non-admin/anonymous callers never reach updateRole.
 */
export async function authorizeAndUpdateRole(
  formData: FormData,
  deps: { readUser: () => Promise<ActionActor>; updateRoleFn: UpdateRoleFn },
): Promise<UserActionState> {
  const actor = await deps.readUser();
  if (!resolveAdminAccess(actor).allowed || !actor) {
    return { status: "error", message: "No tenés permisos para esta acción." };
  }

  const userId = String(formData.get("userId") ?? "").trim();
  const role = String(formData.get("role") ?? "").trim();
  if (!userId || !isUserRole(role)) {
    return { status: "error", message: "Datos inválidos." };
  }

  const result = await deps.updateRoleFn(userId, role, actor.id);
  if (!result.ok) {
    return { status: "error", message: mapMutationError(result.error) };
  }

  return { status: "success", message: "Rol actualizado." };
}

/**
 * Security boundary for the activate/deactivate Server Action. Same contract as
 * authorizeAndUpdateRole: authorize first, mutate only for active ADMIN actors.
 */
export async function authorizeAndSetActive(
  formData: FormData,
  deps: { readUser: () => Promise<ActionActor>; setActiveFn: SetActiveFn },
): Promise<UserActionState> {
  const actor = await deps.readUser();
  if (!resolveAdminAccess(actor).allowed || !actor) {
    return { status: "error", message: "No tenés permisos para esta acción." };
  }

  const userId = String(formData.get("userId") ?? "").trim();
  if (!userId) {
    return { status: "error", message: "Datos inválidos." };
  }
  const isActive = String(formData.get("isActive") ?? "") === "true";

  const result = await deps.setActiveFn(userId, isActive, actor.id);
  if (!result.ok) {
    return { status: "error", message: mapMutationError(result.error) };
  }

  return {
    status: "success",
    message: isActive ? "Usuario activado." : "Usuario desactivado.",
  };
}

/**
 * Security boundary for full-name updates. Authorization is re-checked before
 * validation/mutation so STAFF and anonymous callers never reach the service.
 */
export async function authorizeAndUpdateFullName(
  formData: FormData,
  deps: { readUser: () => Promise<ActionActor>; updateFullNameFn: UpdateFullNameFn },
): Promise<UserActionState> {
  const actor = await deps.readUser();
  if (!resolveAdminAccess(actor).allowed || !actor) {
    return { status: "error", message: "No tenés permisos para esta acción." };
  }

  const userId = String(formData.get("userId") ?? "").trim();
  const parsed = parseUpdateUserFullNameInput({ fullName: formData.get("fullName") });
  if (!userId || !parsed.ok) {
    return { status: "error", message: "El nombre es obligatorio y debe tener hasta 120 caracteres." };
  }

  const result = await deps.updateFullNameFn(userId, parsed.value, actor.id);
  if (!result.ok) {
    return { status: "error", message: mapMutationError(result.error) };
  }

  return { status: "success", message: "Nombre actualizado." };
}

/**
 * Security boundary for password changes. Existing passwords/hashes are never
 * accepted from the client and never returned in action state.
 */
export async function authorizeAndUpdatePassword(
  formData: FormData,
  deps: { readUser: () => Promise<ActionActor>; updatePasswordFn: UpdatePasswordFn },
): Promise<UserActionState> {
  const actor = await deps.readUser();
  if (!resolveAdminAccess(actor).allowed || !actor) {
    return { status: "error", message: "No tenés permisos para esta acción." };
  }

  const userId = String(formData.get("userId") ?? "").trim();
  const password = formData.get("password");
  const passwordConfirm = formData.get("passwordConfirm");
  if (String(password ?? "") !== String(passwordConfirm ?? "")) {
    return { status: "error", message: "Las contraseñas no coinciden." };
  }
  const parsed = parseUpdateUserPasswordInput({ password });
  if (!userId || !parsed.ok) {
    return { status: "error", message: "La contraseña debe tener al menos 8 caracteres." };
  }

  const result = await deps.updatePasswordFn(userId, parsed.value, actor.id);
  if (!result.ok) {
    return { status: "error", message: mapMutationError(result.error) };
  }

  return { status: "success", message: "Contraseña actualizada." };
}

/**
 * Security boundary for the per-user access Server Action. Authorizes the actor
 * first, then validates the posted lists against the catalog. `mode=inherit` stores
 * NULL (follow the profile); `mode=custom` stores exactly the checked modules and
 * permissions.
 */
export async function authorizeAndUpdateAccess(
  formData: FormData,
  deps: { readUser: () => Promise<ActionActor>; updateAccessFn: UpdateAccessFn },
): Promise<UserActionState> {
  const actor = await deps.readUser();
  if (!resolveAdminAccess(actor).allowed || !actor) {
    return { status: "error", message: "No tenés permisos para esta acción." };
  }

  const userId = String(formData.get("userId") ?? "").trim();
  if (!userId) {
    return { status: "error", message: "Datos inválidos." };
  }

  const mode = String(formData.get("mode") ?? "").trim();
  if (mode !== "inherit" && mode !== "custom") {
    return { status: "error", message: "Datos inválidos." };
  }

  let input: UserAccessUpdate;
  if (mode === "inherit") {
    input = { modules: null, permissions: null };
  } else {
    // Posted ids come from our own checkboxes: an unknown id means a tampered form, so reject it
    // instead of silently dropping it (parseAccessOverride drops silently, which suits stored data).
    const postedModules = formData.getAll("module").map((value) => String(value));
    const postedPermissions = formData.getAll("permission").map((value) => String(value));
    const knownModules = postedModules.every((id) => (TOGGLEABLE_MODULES as readonly string[]).includes(id));
    const knownPermissions = postedPermissions.every((id) => (ALL_PERMISSIONS as readonly string[]).includes(id));
    if (!knownModules || !knownPermissions) {
      return { status: "error", message: "Datos inválidos." };
    }
    const modules = parseAccessOverride(postedModules, TOGGLEABLE_MODULES);
    const permissions = parseAccessOverride(postedPermissions, ALL_PERMISSIONS);
    if (!modules.ok || !permissions.ok) {
      return { status: "error", message: "Datos inválidos." };
    }
    input = {
      modules: modules.value as string[],
      permissions: permissions.value as string[],
    };
  }

  const result = await deps.updateAccessFn(userId, input, actor.id);
  if (!result.ok) {
    return { status: "error", message: mapMutationError(result.error) };
  }

  return {
    status: "success",
    message: "Listo",
  };
}

/**
 * Apply a named profile (Consulta / Edición / Admin) in one step: sets role and,
 * for STAFF presets, stores the exact module/permission lists. No separate
 * Staff/Admin UI — the profile is the account type.
 */
export async function authorizeAndApplyProfile(
  formData: FormData,
  deps: {
    readUser: () => Promise<ActionActor>;
    updateRoleFn: UpdateRoleFn;
    updateAccessFn: UpdateAccessFn;
  },
): Promise<UserActionState> {
  const actor = await deps.readUser();
  if (!resolveAdminAccess(actor).allowed || !actor) {
    return { status: "error", message: "No tenés permisos para esta acción." };
  }

  const userId = String(formData.get("userId") ?? "").trim();
  const profileId = String(formData.get("profile") ?? "").trim();
  const profile = findAccessProfile(profileId);
  if (!userId || !profile) {
    return { status: "error", message: "Datos inválidos." };
  }

  const roleResult = await deps.updateRoleFn(userId, profile.role, actor.id);
  if (!roleResult.ok) {
    return { status: "error", message: mapMutationError(roleResult.error) };
  }

  if (profile.role === "ADMIN") {
    return { status: "success", message: "Listo" };
  }

  const applied = applyAccessProfile(profile.id);
  const accessResult = await deps.updateAccessFn(
    userId,
    {
      modules: applied.modules === null ? [...TOGGLEABLE_MODULES] : applied.modules,
      permissions: applied.permissions === null ? [...ALL_PERMISSIONS] : applied.permissions,
    },
    actor.id,
  );
  if (!accessResult.ok) {
    return { status: "error", message: mapMutationError(accessResult.error) };
  }

  return { status: "success", message: "Listo" };
}
