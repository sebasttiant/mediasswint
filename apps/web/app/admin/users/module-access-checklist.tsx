"use client";

import { Lock } from "lucide-react";

import {
  ALWAYS_ON_MODULES,
  MODULE_LABELS,
  PERMISSION_LABELS,
  PERMISSION_MODULE,
  TOGGLEABLE_MODULES,
  ALL_PERMISSIONS,
  type AccessModuleId,
  type AccessPermission,
} from "@/lib/access/policy";

const CHECK_ROW =
  "flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-bold transition-colors";
const CHECK_INPUT = "size-5 shrink-0 accent-brand";

type ModuleAccessChecklistProps = {
  modules: readonly AccessModuleId[];
  permissions: readonly AccessPermission[];
  disabled?: boolean;
  /** When true, module/permission inputs are omitted (preview-only). */
  readOnly?: boolean;
  onToggleModule?: (id: AccessModuleId) => void;
  onTogglePermission?: (permission: AccessPermission) => void;
};

/**
 * ZeroDesk-style module + permission checklist: large tap targets, clear
 * "check = access" copy, always-on rows locked, toggleable menu modules first.
 */
export function ModuleAccessChecklist({
  modules,
  permissions,
  disabled = false,
  readOnly = false,
  onToggleModule,
  onTogglePermission,
}: ModuleAccessChecklistProps) {
  return (
    <div className="space-y-4">
      <fieldset disabled={disabled} className="space-y-2">
        <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-600">
          Módulos del menú (marcá = acceso · desmarcá = sin acceso)
        </legend>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ALWAYS_ON_MODULES.map((id) => (
            <li
              key={id}
              className="flex min-h-12 items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-bold text-emerald-900"
            >
              <input
                type="checkbox"
                checked
                disabled
                readOnly
                className="size-5 shrink-0 accent-emerald-700"
                aria-label={`${MODULE_LABELS[id]} (siempre)`}
              />
              <span className="min-w-0 flex-1">{MODULE_LABELS[id]}</span>
              <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                siempre
              </span>
            </li>
          ))}
          {TOGGLEABLE_MODULES.map((id) => {
            const on = modules.includes(id);
            return (
              <li key={id}>
                <label
                  className={`${CHECK_ROW} ${
                    on
                      ? "border-brand/35 bg-brand/5 text-slate-900"
                      : "border-slate-200 bg-white text-slate-500"
                  } ${disabled || readOnly ? "cursor-default" : ""}`}
                >
                  <input
                    type="checkbox"
                    name={readOnly ? undefined : "module"}
                    value={id}
                    checked={on}
                    disabled={disabled || readOnly}
                    onChange={() => onToggleModule?.(id)}
                    className={CHECK_INPUT}
                  />
                  <span className="min-w-0">{MODULE_LABELS[id]}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset disabled={disabled} className="space-y-2">
        <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-600">
          Permisos de acción
        </legend>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ALL_PERMISSIONS.map((permission) => {
            const moduleId = PERMISSION_MODULE[permission];
            const moduleOn = modules.includes(moduleId);
            const on = permissions.includes(permission);
            return (
              <li key={permission}>
                <label
                  className={`${CHECK_ROW} items-start ${
                    !moduleOn
                      ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                      : on
                        ? "border-brand/35 bg-brand/5 text-slate-900"
                        : "border-slate-200 bg-white text-slate-600"
                  } ${disabled || readOnly || !moduleOn ? "cursor-default" : ""}`}
                >
                  <input
                    type="checkbox"
                    name={readOnly ? undefined : "permission"}
                    value={permission}
                    checked={on}
                    disabled={disabled || readOnly || !moduleOn}
                    onChange={() => onTogglePermission?.(permission)}
                    className={`${CHECK_INPUT} mt-0.5`}
                  />
                  <span className="min-w-0 leading-snug">
                    {PERMISSION_LABELS[permission]}
                    <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                      {MODULE_LABELS[moduleId]}
                      {!moduleOn ? " · módulo apagado" : ""}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
        <Lock size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-400" />
        <span>
          Lo marcado se guarda. Un módulo apagado oculta esa opción del menú y bloquea sus páginas.
          Administración no es delegable: solo la tiene el administrador.
        </span>
      </p>
    </div>
  );
}

export default ModuleAccessChecklist;
