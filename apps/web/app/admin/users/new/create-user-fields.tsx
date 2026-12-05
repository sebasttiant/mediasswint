"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { AlertTriangle, KeyRound, Lock, Mail, ShieldCheck, User } from "lucide-react";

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

const ROLE_OPTIONS = [
  { value: "STAFF", label: "Staff operativo" },
  { value: "ADMIN", label: "Administrador total" },
] as const;

const ROLE_HELP_TEXT =
  "Administrador total puede gestionar usuarios, auditoría y el panel administrativo. Staff operativo solo entra a los módulos y acciones que marques abajo.";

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
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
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
 * Shared presentational fields for the create-user flow. Reused by the in-list
 * modal and the standalone /admin/users/new page so both look identical and
 * keep the same labels, icons, and validation hints. The owning form supplies
 * the action state + pending flag from its own useActionState.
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
    <div className="space-y-4">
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
        <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Perfil sugerido</p>
        <input type="hidden" name="profile" value={profileId} />
        <div className="grid gap-2 sm:grid-cols-3">
          {ACCESS_PROFILES.map((profile) => {
            const active = profile.id === profileId;
            return (
              <button
                key={profile.id}
                type="button"
                disabled={isPending}
                onClick={() => selectProfile(profile.id)}
                className={`min-h-14 rounded-xl border px-3.5 py-3 text-left transition-colors ${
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
      </div>

      <IconedField id="create-user-fullName" label="Nombre completo" icon={User} error={errorFor(state, "fullName")}>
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
        <IconedField id="create-user-password" label="Contraseña" icon={Lock} error={errorFor(state, "password")}>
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

      <div className="space-y-1.5">
        <label htmlFor="create-user-role" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
          Rol de acceso
        </label>
        <input type="hidden" name="role" value={selected.role} />
        <div className="relative">
          <ShieldCheck
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden={true}
          />
          <select
            id="create-user-role"
            value={selected.role}
            disabled
            aria-invalid={Boolean(errorFor(state, "role"))}
            aria-describedby="create-user-role-help"
            className={`${fieldClasses(Boolean(errorFor(state, "role")))} pr-3`}
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <p id="create-user-role-help" className="text-xs leading-relaxed text-slate-500">
          {ROLE_HELP_TEXT} El perfil <strong className="font-semibold text-slate-600">{selected.label}</strong> fija
          este rol
          {selected.id === "admin" ? "." : " y podés ajustar los checks abajo."}
        </p>
        {errorFor(state, "role") ? (
          <p role="alert" className="text-xs font-medium text-red-600">
            {errorFor(state, "role")}
          </p>
        ) : null}
      </div>

      {selected.role === "STAFF" ? (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 sm:p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Acceso al menú y acciones
          </p>
          <p className="text-xs font-medium text-slate-600">
            Solo lo marcado tiene acceso. Lo desmarcado no aparece en el menú ni se puede usar.
          </p>
          <ModuleAccessChecklist
            modules={modules}
            permissions={permissions}
            disabled={isPending}
            onToggleModule={toggleModule}
            onTogglePermission={togglePermission}
          />
        </div>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold uppercase tracking-wide text-white shadow-sm transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Registrando…" : "Registrar usuario"}
      </button>
    </div>
  );
}

export default CreateUserFields;
