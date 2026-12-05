"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { AlertTriangle, KeyRound, Lock, Mail, User } from "lucide-react";

import {
  PERMISSION_MODULE,
  TOGGLEABLE_MODULES,
  resolveEffectiveAccess,
  type AccessModuleId,
  type AccessPermission,
} from "@/lib/access/policy";
import { ACCESS_PROFILES, applyAccessProfile, type AccessProfileId } from "@/lib/access/profiles";

import { ModuleAccessChecklist } from "../module-access-checklist";

import { errorFor, type CreateUserFormState } from "./create-user-state";

const FIELD_BASE =
  "h-11 w-full rounded-xl border bg-white pl-11 pr-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:ring-2 disabled:opacity-60";

function fieldClasses(hasError: boolean): string {
  return hasError
    ? `${FIELD_BASE} border-red-300 focus:border-red-400 focus:ring-red-100`
    : `${FIELD_BASE} border-slate-200 focus:border-brand/40 focus:ring-brand/10`;
}

type IconedFieldProps = {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;
  error?: string;
  children: (props: { id: string; className: string; "aria-invalid": boolean }) => ReactNode;
};

function IconedField({ id, label, icon: Icon, error, children }: IconedFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <div className="relative">
        <Icon
          size={16}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          aria-hidden={true}
        />
        {children({ id, className: fieldClasses(Boolean(error)), "aria-invalid": Boolean(error) })}
      </div>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function accessFromProfile(profileId: AccessProfileId): {
  modules: AccessModuleId[];
  permissions: AccessPermission[];
} {
  const applied = applyAccessProfile(profileId);
  if (applied.role === "ADMIN") {
    return { modules: [], permissions: [] };
  }
  if (applied.modules === null && applied.permissions === null) {
    const defaults = resolveEffectiveAccess("STAFF", null, null);
    return {
      modules: defaults.modules.filter((id) => TOGGLEABLE_MODULES.includes(id)),
      permissions: [...defaults.permissions],
    };
  }
  return {
    modules: (applied.modules ?? []).filter((id): id is AccessModuleId => TOGGLEABLE_MODULES.includes(id)),
    permissions: [...(applied.permissions ?? [])],
  };
}

/**
 * Create-user fields: identity + profile selection + optional access checklist.
 * The profile chips set the role; there is no separate role dropdown.
 */
export function CreateUserFields({
  state,
  isPending,
}: {
  state: CreateUserFormState;
  isPending: boolean;
}) {
  const formError = errorFor(state, "form");
  const [profileId, setProfileId] = useState<AccessProfileId>("edicion");
  const selected = ACCESS_PROFILES.find((profile) => profile.id === profileId) ?? ACCESS_PROFILES[1]!;
  const [modules, setModules] = useState<AccessModuleId[]>(() => accessFromProfile("edicion").modules);
  const [permissions, setPermissions] = useState<AccessPermission[]>(
    () => accessFromProfile("edicion").permissions,
  );

  function selectProfile(id: AccessProfileId) {
    setProfileId(id);
    const next = accessFromProfile(id);
    setModules(next.modules);
    setPermissions(next.permissions);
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
    <div className="space-y-5">
      {formError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Perfil</p>
        <input type="hidden" name="profile" value={profileId} />
        <input type="hidden" name="role" value={selected.role} />
        <div
          role="radiogroup"
          aria-label="Perfil de acceso"
          className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
        >
          {ACCESS_PROFILES.map((profile) => {
            const active = profile.id === profileId;
            return (
              <button
                key={profile.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={isPending}
                onClick={() => selectProfile(profile.id)}
                className={`rounded-lg px-3 py-2.5 text-center text-sm font-bold transition-colors ${
                  active
                    ? "bg-white text-brand shadow-sm ring-1 ring-brand/20"
                    : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
                }`}
              >
                {profile.label}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-slate-500">{selected.description}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <div className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Datos</p>
          <IconedField
            id="create-user-fullName"
            label="Nombre completo"
            icon={User}
            error={errorFor(state, "fullName")}
          >
            {(props) => (
              <input
                {...props}
                name="fullName"
                type="text"
                required
                maxLength={120}
                autoComplete="name"
                placeholder="María Gómez"
                defaultValue=""
              />
            )}
          </IconedField>

          <IconedField id="create-user-email" label="Correo" icon={Mail} error={errorFor(state, "email")}>
            {(props) => (
              <input
                {...props}
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="maria.gomez@correo.com"
                defaultValue=""
              />
            )}
          </IconedField>

          <div className="grid gap-4 sm:grid-cols-2">
            <IconedField
              id="create-user-password"
              label="Contraseña"
              icon={Lock}
              error={errorFor(state, "password")}
            >
              {(props) => (
                <input
                  {...props}
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  defaultValue=""
                />
              )}
            </IconedField>

            <IconedField
              id="create-user-password-confirm"
              label="Confirmar"
              icon={KeyRound}
              error={errorFor(state, "passwordConfirm")}
            >
              {(props) => (
                <input
                  {...props}
                  name="passwordConfirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Repetí la contraseña"
                  defaultValue=""
                />
              )}
            </IconedField>
          </div>
          {errorFor(state, "role") ? (
            <p role="alert" className="text-xs font-medium text-red-600">
              {errorFor(state, "role")}
            </p>
          ) : null}
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Acceso</p>
          {selected.role === "STAFF" ? (
            <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <ModuleAccessChecklist
                modules={modules}
                permissions={permissions}
                disabled={isPending}
                density="compact"
                onToggleModule={toggleModule}
                onTogglePermission={togglePermission}
              />
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-900">
              Control total: usuarios, auditoría y todos los módulos.
            </div>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-[12rem] sm:px-6"
      >
        {isPending ? "Registrando…" : "Registrar usuario"}
      </button>
    </div>
  );
}

export default CreateUserFields;
