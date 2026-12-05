"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";

import {
  TOGGLEABLE_MODULES,
  ALL_PERMISSIONS,
  PERMISSION_MODULE,
  resolveEffectiveAccess,
  type AccessModuleId,
  type AccessPermission,
} from "@/lib/access/policy";

import { ModuleAccessChecklist } from "./module-access-checklist";
import { updateUserAccessAction } from "./actions";
import { INITIAL_USER_ACTION_STATE, type UserActionState } from "./user-actions-core";
import type { UsersRow } from "./users-view";

const SUBMIT_CLASS =
  "inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60";

function Feedback({ state }: { state: UserActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`mt-2 flex items-center gap-1.5 text-sm font-medium ${
        isError ? "text-red-600" : "text-emerald-600"
      }`}
    >
      {isError ? <AlertTriangle size={14} aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
      <span>{state.message}</span>
    </p>
  );
}

function asIdList<T extends string>(value: unknown, known: readonly T[]): T[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((entry): entry is T => typeof entry === "string" && (known as readonly string[]).includes(entry));
}

function staffDefaults(): { modules: AccessModuleId[]; permissions: AccessPermission[] } {
  const defaults = resolveEffectiveAccess("STAFF", null, null);
  return {
    modules: defaults.modules.filter((id) => TOGGLEABLE_MODULES.includes(id)),
    permissions: [...defaults.permissions],
  };
}

/** Fine-tune modules/actions for STAFF. Profiles live in ProfilePicker. */
export function UserAccessForm({ user, displayName }: { user: UsersRow; displayName: string }) {
  const [state, action, pending] = useActionState(updateUserAccessAction, INITIAL_USER_ACTION_STATE);

  const storedModules = asIdList<AccessModuleId>(user.accessModules, TOGGLEABLE_MODULES);
  const storedPermissions = asIdList<AccessPermission>(user.accessPermissions, ALL_PERMISSIONS);
  const defaults = staffDefaults();

  const [modules, setModules] = useState<AccessModuleId[]>(() => storedModules ?? defaults.modules);
  const [permissions, setPermissions] = useState<AccessPermission[]>(
    () => storedPermissions ?? defaults.permissions,
  );

  if (user.role === "ADMIN") {
    return (
      <p className="flex min-h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-600">
        <Lock size={16} aria-hidden="true" className="shrink-0 text-slate-500" />
        Acceso completo
      </p>
    );
  }

  function toggleModule(id: AccessModuleId) {
    const turningOff = modules.includes(id);
    setModules(turningOff ? modules.filter((entry) => entry !== id) : [...modules, id]);
    if (turningOff) {
      setPermissions(permissions.filter((perm) => PERMISSION_MODULE[perm] !== id));
    }
  }

  function togglePermission(permission: AccessPermission) {
    setPermissions((current) =>
      current.includes(permission) ? current.filter((entry) => entry !== permission) : [...current, permission],
    );
  }

  return (
    <form action={action} aria-label={`Acceso de ${displayName}`} className="space-y-4">
      <input type="hidden" name="userId" value={user.id} />
      <input type="hidden" name="mode" value="custom" />

      <ModuleAccessChecklist
        modules={modules}
        permissions={permissions}
        disabled={pending}
        density="comfortable"
        onToggleModule={toggleModule}
        onTogglePermission={togglePermission}
      />

      <button type="submit" disabled={pending} className={SUBMIT_CLASS}>
        {pending ? "Guardando…" : "Guardar menú"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export default UserAccessForm;
