import { ALL_PERMISSIONS, TOGGLEABLE_MODULES } from "@/lib/access/policy";
import { findAccessProfile } from "@/lib/access/profiles";
import type { SafeUser, UserAccessUpdate } from "@/lib/users";
import {
  parseCreateUserInput,
  type CreateUserInput,
  type ValidationError,
} from "@/lib/users-input";

import { resolveAdminAccess, type AdminAccessUser } from "../../admin-access";

export type CreateUserFormState = {
  status: "idle" | "error" | "success";
  errors: ValidationError[];
};

export const INITIAL_CREATE_USER_STATE: CreateUserFormState = {
  status: "idle",
  errors: [],
};

export type CreateUserResult =
  | { ok: true; value: SafeUser }
  | { ok: false; error: "CONFLICT" | "NOT_FOUND" | "UNKNOWN" };

export type CreateUserFn = (input: CreateUserInput) => Promise<CreateUserResult>;

export type UpdateAccessOnCreateFn = (
  id: string,
  input: UserAccessUpdate,
  actorUserId: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

function formField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Pure submit pipeline: parse FormData → validate → call createUser → map the
 * service result to a form state. No redirect happens here so it stays testable.
 */
export async function submitCreateUser(
  formData: FormData,
  createUserFn: CreateUserFn,
  options?: {
    actorUserId?: string;
    updateAccessFn?: UpdateAccessOnCreateFn;
  },
): Promise<CreateUserFormState> {
  const password = formField(formData, "password");
  const passwordConfirm = formField(formData, "passwordConfirm");
  if (password !== passwordConfirm) {
    return {
      status: "error",
      errors: [{ field: "passwordConfirm", message: "Las contraseñas no coinciden." }],
    };
  }

  const profileId = formField(formData, "profile");
  const profile = profileId ? findAccessProfile(profileId) : null;
  const role = profile ? profile.role : formField(formData, "role");

  const parsed = parseCreateUserInput({
    email: formField(formData, "email"),
    fullName: formField(formData, "fullName"),
    role,
    password,
  });

  if (!parsed.ok) {
    return { status: "error", errors: parsed.errors };
  }

  const result = await createUserFn(parsed.value);

  if (!result.ok) {
    if (result.error === "CONFLICT") {
      return {
        status: "error",
        errors: [{ field: "email", message: "Ya existe un usuario con ese email." }],
      };
    }
    return {
      status: "error",
      errors: [{ field: "form", message: "No se pudo crear el usuario." }],
    };
  }

  // STAFF access is exactly the checked modules/permissions — never "inherit = all".
  if (parsed.value.role === "STAFF" && options?.updateAccessFn && options.actorUserId) {
    const postedModules = formData.getAll("module").map((value) => String(value));
    const postedPermissions = formData.getAll("permission").map((value) => String(value));
    const knownModules = postedModules.every((id) => (TOGGLEABLE_MODULES as readonly string[]).includes(id));
    const knownPermissions = postedPermissions.every((id) => (ALL_PERMISSIONS as readonly string[]).includes(id));
    if (!knownModules || !knownPermissions) {
      return {
        status: "error",
        errors: [
          {
            field: "form",
            message: "Usuario creado, pero el acceso marcado no es válido. Editá el usuario.",
          },
        ],
      };
    }

    const accessResult = await options.updateAccessFn(
      result.value.id,
      {
        modules: [...new Set(postedModules)],
        permissions: [...new Set(postedPermissions)],
      },
      options.actorUserId,
    );
    if (!accessResult.ok) {
      return {
        status: "error",
        errors: [
          {
            field: "form",
            message: "Usuario creado, pero no se pudo aplicar el acceso marcado. Editá el usuario.",
          },
        ],
      };
    }
  }

  return { status: "success", errors: [] };
}

export type AuthorizeAndCreateUserDeps = {
  readUser: () => Promise<AdminAccessUser | null>;
  createUserFn: CreateUserFn;
  updateAccessFn?: UpdateAccessOnCreateFn;
};

/**
 * Security boundary for the Server Action. A Server Action is its own POST
 * endpoint, so the page-level guard does NOT protect it — authorization must be
 * re-checked here before any mutation. Non-admin/unauthenticated callers never
 * reach createUser().
 */
export async function authorizeAndCreateUser(
  formData: FormData,
  deps: AuthorizeAndCreateUserDeps,
): Promise<CreateUserFormState> {
  const user = await deps.readUser();
  const access = resolveAdminAccess(user);

  if (!access.allowed || !user) {
    return {
      status: "error",
      errors: [{ field: "form", message: "No tenés permisos para crear usuarios." }],
    };
  }

  return submitCreateUser(formData, deps.createUserFn, {
    actorUserId: user.id,
    updateAccessFn: deps.updateAccessFn,
  });
}

export function errorFor(state: CreateUserFormState, field: string): string | undefined {
  return state.errors.find((error) => error.field === field)?.message;
}

export function resolveCreateUserRedirect(state: CreateUserFormState): string | null {
  return state.status === "success" ? "/admin/users" : null;
}
