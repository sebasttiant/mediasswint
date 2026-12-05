"use client";

import { Check, Eye, PencilLine, Shield } from "lucide-react";

import { ACCESS_PROFILES, type AccessProfileId } from "@/lib/access/profiles";

type ProfilePickerProps = {
  value: AccessProfileId;
  onChange: (id: AccessProfileId) => void;
  disabled?: boolean;
  name?: string;
};

const PROFILE_ICON = {
  consulta: Eye,
  edicion: PencilLine,
  admin: Shield,
} as const;

/** Consulta / Edición / Admin — the only account-type control. */
export function ProfilePicker({
  value,
  onChange,
  disabled = false,
  name = "profile",
}: ProfilePickerProps) {
  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <div
        role="radiogroup"
        aria-label="Perfil"
        className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1.5"
      >
        {ACCESS_PROFILES.map((profile) => {
          const active = profile.id === value;
          const Icon = PROFILE_ICON[profile.id];
          return (
            <button
              key={profile.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(profile.id)}
              className={`relative flex flex-col items-center gap-1.5 rounded-xl px-2 py-3.5 text-center transition-all ${
                active
                  ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80"
                  : "text-slate-500 hover:bg-white/60 hover:text-slate-800"
              } disabled:opacity-60`}
            >
              {active ? (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white">
                  <Check size={10} strokeWidth={3} aria-hidden="true" />
                </span>
              ) : null}
              <Icon
                size={18}
                className={active ? "text-brand" : "text-slate-400"}
                aria-hidden="true"
              />
              <span className="text-sm font-bold leading-none">{profile.label}</span>
              <span className="text-[11px] leading-tight text-slate-400">{profile.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default ProfilePicker;
