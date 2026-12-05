"use client";

import {
  MODULE_LABELS,
  PERMISSION_LABELS,
  PERMISSION_MODULE,
  TOGGLEABLE_MODULES,
  ALL_PERMISSIONS,
  type AccessModuleId,
  type AccessPermission,
} from "@/lib/access/policy";

type ModuleAccessChecklistProps = {
  modules: readonly AccessModuleId[];
  permissions: readonly AccessPermission[];
  disabled?: boolean;
  readOnly?: boolean;
  /** Compact = lighter rows for dialogs; comfortable = larger cards. */
  density?: "compact" | "comfortable";
  onToggleModule?: (id: AccessModuleId) => void;
  onTogglePermission?: (permission: AccessPermission) => void;
};

/**
 * Module + permission checklist. Compact density is for create/edit dialogs;
 * comfortable keeps larger tap targets when space allows.
 */
export function ModuleAccessChecklist({
  modules,
  permissions,
  disabled = false,
  readOnly = false,
  density = "compact",
  onToggleModule,
  onTogglePermission,
}: ModuleAccessChecklistProps) {
  const compact = density === "compact";
  const row = compact
    ? "flex min-h-9 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors"
    : "flex min-h-11 cursor-pointer select-none items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors";
  const inputClass = compact ? "size-4 shrink-0 accent-brand" : "size-[1.125rem] shrink-0 accent-brand";

  function rowTone(on: boolean, blocked = false) {
    if (compact) {
      if (blocked) return "cursor-not-allowed text-slate-400";
      return on
        ? "bg-brand/5 font-semibold text-slate-900"
        : "text-slate-600 hover:bg-slate-50";
    }
    if (blocked) return "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400";
    return on
      ? "border-brand/35 bg-brand/5 text-slate-900"
      : "border-slate-200 bg-white text-slate-600";
  }

  return (
    <div className={compact ? "space-y-4" : "space-y-4"}>
      <fieldset disabled={disabled} className="space-y-2">
        <legend className="mb-1 text-sm font-semibold text-slate-700">Módulos</legend>
        <ul className={compact ? "grid gap-0.5 sm:grid-cols-2" : "grid gap-2 sm:grid-cols-2"}>
          {TOGGLEABLE_MODULES.map((id) => {
            const on = modules.includes(id);
            return (
              <li key={id}>
                <label className={`${row} ${rowTone(on)} ${disabled || readOnly ? "cursor-default" : ""}`}>
                  <input
                    type="checkbox"
                    name={readOnly ? undefined : "module"}
                    value={id}
                    checked={on}
                    disabled={disabled || readOnly}
                    onChange={() => onToggleModule?.(id)}
                    className={inputClass}
                  />
                  <span className="min-w-0">{MODULE_LABELS[id]}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset disabled={disabled} className="space-y-2">
        <legend className="mb-1 text-sm font-semibold text-slate-700">Acciones</legend>
        <ul className={compact ? "grid gap-0.5 sm:grid-cols-2" : "grid gap-2 sm:grid-cols-2"}>
          {ALL_PERMISSIONS.map((permission) => {
            const moduleId = PERMISSION_MODULE[permission];
            const moduleOn = modules.includes(moduleId);
            const on = permissions.includes(permission);
            const blocked = !moduleOn;
            return (
              <li key={permission}>
                <label
                  className={`${row} ${rowTone(on, blocked)} ${
                    disabled || readOnly || blocked ? "cursor-default" : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    name={readOnly ? undefined : "permission"}
                    value={permission}
                    checked={on}
                    disabled={disabled || readOnly || blocked}
                    onChange={() => onTogglePermission?.(permission)}
                    className={inputClass}
                  />
                  <span className="min-w-0 leading-snug">{PERMISSION_LABELS[permission]}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
    </div>
  );
}

export default ModuleAccessChecklist;
