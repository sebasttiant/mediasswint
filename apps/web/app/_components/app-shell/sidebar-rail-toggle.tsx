"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

type SidebarRailToggleProps = {
  collapsed: boolean;
  onToggle: () => void;
};

/** Desktop only: the sidebar is static from md up, so this control lives in the top bar there. */
export function SidebarRailToggle({ collapsed, onToggle }: SidebarRailToggleProps) {
  const label = collapsed ? "Expandir menú de navegación" : "Contraer menú de navegación";
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={!collapsed}
      title={label}
      className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 md:inline-flex"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
