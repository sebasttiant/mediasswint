"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock, RotateCcw } from "lucide-react";

import {
  ALWAYS_ON_MODULES,
  MODULE_LABELS,
  PERMISSION_LABELS,
  PERMISSION_MODULE,
  TOGGLEABLE_MODULES,
  ALL_PERMISSIONS,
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

import { updateUserAccessAction } from "./actions";
import { INITIAL_USER_ACTION_STATE, type UserActionState } from "./user-actions-core";
import type { UsersRow } from "./users-view";

const SUBMIT_CLASS =
  "inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60";
const GHOST_CLASS =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:opacity-60";
const LABEL_CLASS = "text-xs font-semibold uppercase tracking-wide text-slate-600";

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

/**
 * Per-user modules and permissions (ZeroDesk model): the profile gives the defaults;
 * an explicit list replaces them; "Usar perfil" stores NULL to inherit again.
 * Administrators are shown as full access and are not restricted.
 */
export function UserAccessForm({ user, displayName }: { user: UsersRow; displayName: string }) {
  const [state, action, pending] = useActionState(updateUserAccessAction, INITIAL_USER_ACTION_STATE);

  const storedModules = asIdList<AccessModuleId>(user.accessModules, TOGGLEABLE_MODULES);
  const storedPermissions = asIdList<AccessPermission>(user.accessPermissions, ALL_PERMISSIONS);
  const inheritedAtStart = storedModules === null && storedPermissions === null;

  const profileDefaults = resolveEffectiveAccess("STAFF", null, null);
  const [inherit, setInherit] = useState(inheritedAtStart);
  const [modules, setModules] = useState<AccessModuleId[]>(
    () => storedModules ?? profileDefaults.modules.filter((id) => TOGGLEABLE_MODULES.includes(id)),
  );
  const [permissions, setPermissions] = useState<AccessPermission[]>(
    () => storedPermissions ?? [...profileDefaults.permissions],
  );

  if (user.role === "ADMIN") {
    return (
      <section aria-label="Acceso del usuario" className="space-y-2">
        <p className={LABEL_CLASS}>Acceso por módulo</p>
        <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
          <Lock size={14} aria-hidden="true" className="shrink-0 text-slate-500" />
          Los administradores tienen acceso completo a todos los módulos y permisos.
        </p>
      </section>
    );
  }

  const effective = resolveEffectiveAccess("STAFF", inherit ? null : modules, inherit ? null : permissions);

  function toggleModule(id: AccessModuleId) {
    setInherit(false);
    const turningOff = modules.includes(id);
    setModules(turningOff ? modules.filter((entry) => entry !== id) : [...modules, id]);
    // Turning a module off also drops its permissions, so the saved state is unambiguous.
    if (turningOff) {
      setPermissions(permissions.filter((perm) => PERMISSION_MODULE[perm] !== id));
    }
  }

  function togglePermission(permission: AccessPermission) {
    setInherit(false);
    setPermissions((current) =>
      current.includes(permission) ? current.filter((entry) => entry !== permission) : [...current, permission],
    );
  }

  function resetToEdicionPreset() {
    setInherit(true);
    setModules(profileDefaults.modules.filter((id) => TOGGLEABLE_MODULES.includes(id)));
    setPermissions([...profileDefaults.permissions]);
  }

  function applyNamedProfile(id: AccessProfileId) {
    if (id === "admin") {
      // Role change stays in the Rol section; here we only apply STAFF presets.
      return;
    }
    const applied = applyAccessProfile(id);
    if (applied.modules === null && applied.permissions === null) {
      resetToEdicionPreset();
      return;
    }
    setInherit(false);
    setModules(
      (applied.modules ?? []).filter((moduleId): moduleId is AccessModuleId =>
        TOGGLEABLE_MODULES.includes(moduleId),
      ),
    );
    setPermissions([...(applied.permissions ?? [])]);
  }

  const suggested = suggestAccessProfileId({
    role: user.role,
    modules: inherit ? null : modules,
    permissions: inherit ? null : permissions,
  });

  const staffProfiles = ACCESS_PROFILES.filter((profile) => profile.id !== "admin");

  return (
    <form action={action} aria-label={`Acceso de ${displayName}`} className="space-y-4">
      <input type="hidden" name="userId" value={user.id} />
      <input type="hidden" name="mode" value={inherit ? "inherit" : "custom"} />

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
            onClick={resetToEdicionPreset}
            disabled={pending || inherit}
            className={GHOST_CLASS}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Edición (por defecto)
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
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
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
        <p className="text-xs text-slate-500">
          Para el perfil Admin, cambiá el rol arriba a Administrador total. Ese rol no se reduce por módulos.
        </p>
      </div>

      <fieldset disabled={pending} className="space-y-2">
        <legend className="mb-2 text-xs text-slate-500">Módulos visibles en el menú</legend>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ALWAYS_ON_MODULES.map((id) => (
            <li
              key={id}
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"
            >
              <Lock size={14} aria-hidden="true" />
              {MODULE_LABELS[id]}
              <span className="ml-auto text-[11px] font-bold uppercase tracking-wide text-emerald-700">siempre</span>
            </li>
          ))}
          {TOGGLEABLE_MODULES.map((id) => {
            const on = effective.modules.includes(id);
            return (
              <li key={id}>
                <label
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                    on ? "border-brand/30 bg-brand/5 text-slate-900" : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="module"
                    value={id}
                    checked={on}
                    disabled={inherit}
                    onChange={() => toggleModule(id)}
                    className="size-4 accent-brand"
                  />
                  {MODULE_LABELS[id]}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset disabled={pending} className="space-y-2">
        <legend className="mb-2 text-xs text-slate-500">Permisos de acción</legend>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ALL_PERMISSIONS.map((permission) => {
            const moduleOn = effective.modules.includes(PERMISSION_MODULE[permission]);
            const on = effective.permissions.includes(permission);
            return (
              <li key={permission}>
                <label
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                    !moduleOn
                      ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                      : on
                        ? "cursor-pointer border-brand/30 bg-brand/5 font-semibold text-slate-900"
                        : "cursor-pointer border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="permission"
                    value={permission}
                    checked={on}
                    disabled={inherit || !moduleOn}
                    onChange={() => togglePermission(permission)}
                    className="mt-0.5 size-4 accent-brand"
                  />
                  <span className="min-w-0">
                    {PERMISSION_LABELS[permission]}
                    <span className="block text-xs font-medium text-slate-500">
                      {MODULE_LABELS[PERMISSION_MODULE[permission]]}
                      {!moduleOn ? " · módulo apagado" : ""}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <p className="text-xs leading-relaxed text-slate-500">
        Lo que marques se guarda. Un módulo apagado oculta el menú y bloquea sus páginas y permisos. Administración
        no es delegable: solo la tiene el administrador.
      </p>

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
