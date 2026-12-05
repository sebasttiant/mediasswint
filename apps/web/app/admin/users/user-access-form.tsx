"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock, RotateCcw } from "lucide-react";

import {
  TOGGLEABLE_MODULES,
  ALL_PERMISSIONS,
  PERMISSION_MODULE,
  resolveEffectiveAccess,
  type AccessModuleId,
  type AccessPermission,
} from "@/lib/access/policy";
import {
  ACCESS_PROFILES,
  applyAccessProfile,
  suggestAccessProfileId,
  type AccessProfileId,
} from "@/lib/access/profiles";

import { Badge } from "../../_components/ui/badge";

import { ModuleAccessChecklist } from "./module-access-checklist";
import { updateUserAccessAction } from "./actions";
import { INITIAL_USER_ACTION_STATE, type UserActionState } from "./user-actions-core";
import type { UsersRow } from "./users-view";

const SUBMIT_CLASS =
  "inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60";
const GHOST_CLASS =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:opacity-60";
const LABEL_CLASS = "text-xs font-bold uppercase tracking-wide text-slate-600";
const PROFILE_CHIP =
  "min-h-14 rounded-xl border px-3.5 py-3 text-left transition-colors disabled:opacity-60";

function Feedback({ state }: { state: UserActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${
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

/**
 * Per-user modules and permissions. What is checked is what is saved and granted —
 * nothing more. Profile chips only pre-fill the checkboxes.
 */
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
      <section aria-label="Acceso del usuario" className="space-y-2">
        <p className={LABEL_CLASS}>Acceso por módulo</p>
        <p className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-semibold text-slate-600">
          <Lock size={16} aria-hidden="true" className="shrink-0 text-slate-500" />
          Los administradores tienen acceso completo a todos los módulos y permisos.
        </p>
      </section>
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

  function applyNamedProfile(id: AccessProfileId) {
    if (id === "admin") return;
    const applied = applyAccessProfile(id);
    if (applied.modules === null && applied.permissions === null) {
      const next = staffDefaults();
      setModules(next.modules);
      setPermissions(next.permissions);
      return;
    }
    setModules(
      (applied.modules ?? []).filter((moduleId): moduleId is AccessModuleId =>
        TOGGLEABLE_MODULES.includes(moduleId),
      ),
    );
    setPermissions([...(applied.permissions ?? [])]);
  }

  const suggested = suggestAccessProfileId({
    role: user.role,
    modules,
    permissions,
  });

  const staffProfiles = ACCESS_PROFILES.filter((profile) => profile.id !== "admin");
  const matchesEdicion = suggested === "edicion";

  return (
    <form action={action} aria-label={`Acceso de ${displayName}`} className="space-y-4">
      <input type="hidden" name="userId" value={user.id} />
      {/* Always persist exactly the checked lists — never "inherit = everything". */}
      <input type="hidden" name="mode" value="custom" />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p className={LABEL_CLASS}>Perfiles sugeridos</p>
            <Badge variant={suggested ? "brand" : "neutral"}>
              {suggested ? ACCESS_PROFILES.find((profile) => profile.id === suggested)?.label : "Personalizado"}
            </Badge>
          </div>
          <button
            type="button"
            onClick={() => applyNamedProfile("edicion")}
            disabled={pending || matchesEdicion}
            className={GHOST_CLASS}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Edición (todo marcado)
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {staffProfiles.map((profile) => {
            const active = suggested === profile.id;
            return (
              <button
                key={profile.id}
                type="button"
                disabled={pending}
                onClick={() => applyNamedProfile(profile.id)}
                className={`${PROFILE_CHIP} ${
                  active
                    ? "border-brand/40 bg-brand/5 ring-1 ring-brand/20"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <span className="block text-sm font-bold text-slate-900">{profile.label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{profile.description}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs font-medium text-slate-600">
          Solo lo marcado tiene acceso. Lo desmarcado queda fuera del menú y de las acciones.
        </p>
      </div>

      <ModuleAccessChecklist
        modules={modules}
        permissions={permissions}
        disabled={pending}
        onToggleModule={toggleModule}
        onTogglePermission={togglePermission}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={SUBMIT_CLASS}>
          {pending ? "Guardando…" : "Guardar acceso"}
        </button>
      </div>
      <Feedback state={state} />
    </form>
  );
}

export default UserAccessForm;
