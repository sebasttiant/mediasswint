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
import { applyAccessProfile, type AccessProfileId } from "@/lib/access/profiles";

import { ModuleAccessChecklist } from "../module-access-checklist";
import { ProfilePicker } from "../profile-picker";

import { errorFor, type CreateUserFormState } from "./create-user-state";

const FIELD_BASE =
  "h-11 w-full rounded-xl border bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:ring-2 disabled:opacity-60";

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
      <label htmlFor={id} className="block text-sm font-medium text-slate-600">
        {label}
      </label>
      <div className="relative">
        <Icon
          size={15}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          aria-hidden={true}
        />
        {children({ id, className: fieldClasses(Boolean(error)), "aria-invalid": Boolean(error) })}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function accessFromProfile(profileId: AccessProfileId): {
  modules: AccessModuleId[];
  permissions: AccessPermission[];
  role: "STAFF" | "ADMIN";
} {
  const applied = applyAccessProfile(profileId);
  if (applied.role === "ADMIN") {
    return { modules: [], permissions: [], role: "ADMIN" };
  }
  if (applied.modules === null && applied.permissions === null) {
    const defaults = resolveEffectiveAccess("STAFF", null, null);
    return {
      modules: defaults.modules.filter((id) => TOGGLEABLE_MODULES.includes(id)),
      permissions: [...defaults.permissions],
      role: "STAFF",
    };
  }
  return {
    modules: (applied.modules ?? []).filter((id): id is AccessModuleId => TOGGLEABLE_MODULES.includes(id)),
    permissions: [...(applied.permissions ?? [])],
    role: "STAFF",
  };
}

export const CREATE_USER_SUBMIT_CLASS =
  "inline-flex h-11 w-full items-center justify-center rounded-full bg-brand px-8 text-sm font-bold text-white shadow-[0_10px_24px_rgba(179,3,3,0.28)] transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

export function CreateUserFields({
  state,
  isPending,
  showSubmit = true,
}: {
  state: CreateUserFormState;
  isPending: boolean;
  /** False when the caller renders the submit button elsewhere (drawer footer). */
  showSubmit?: boolean;
}) {
  const formError = errorFor(state, "form");
  const [profileId, setProfileId] = useState<AccessProfileId>("edicion");
  const [modules, setModules] = useState<AccessModuleId[]>(() => accessFromProfile("edicion").modules);
  const [permissions, setPermissions] = useState<AccessPermission[]>(
    () => accessFromProfile("edicion").permissions,
  );
  const role = accessFromProfile(profileId).role;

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
    <div className="@container space-y-6">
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
        <p className="text-sm font-medium text-slate-600">Perfil</p>
        <input type="hidden" name="role" value={role} />
        <ProfilePicker value={profileId} onChange={selectProfile} disabled={isPending} />
      </div>

      <div className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] @3xl:gap-8">
        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-600">Datos</p>
          <IconedField
            id="create-user-fullName"
            label="Nombre"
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
                placeholder="maria@correo.com"
                defaultValue=""
              />
            )}
          </IconedField>

          <div className="grid gap-3 @sm:grid-cols-2">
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
                  placeholder="Mín. 8"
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
                  placeholder="Repetí"
                  defaultValue=""
                />
              )}
            </IconedField>
          </div>
          {errorFor(state, "role") ? (
            <p role="alert" className="text-sm font-medium text-red-600">
              {errorFor(state, "role")}
            </p>
          ) : null}
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-600">Menú</p>
          {role === "STAFF" ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <ModuleAccessChecklist
                modules={modules}
                permissions={permissions}
                disabled={isPending}
                density="comfortable"
                onToggleModule={toggleModule}
                onTogglePermission={togglePermission}
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm font-medium text-emerald-800">
              Acceso completo a todo el sistema
            </div>
          )}
        </div>
      </div>

      {showSubmit ? (
        <div className="flex justify-end">
          <button type="submit" disabled={isPending} className={CREATE_USER_SUBMIT_CLASS}>
            {isPending ? "Creando…" : "Crear"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default CreateUserFields;
