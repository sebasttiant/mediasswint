"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, Search } from "lucide-react";

import { ThemeToggle } from "../theme/theme-toggle";
import { Breadcrumbs } from "./breadcrumbs";
import { SidebarRailToggle } from "./sidebar-rail-toggle";
import { UserMenu } from "./user-menu";

type TopbarProps = {
  userLabel?: string;
  /** Opens the mobile navigation drawer (hidden from md up, where the sidebar is static). */
  onMenuClick?: () => void;
  /** Desktop rail state; when provided, the top bar shows the collapse toggle (md and up). */
  railCollapsed?: boolean;
  onToggleRail?: () => void;
};

function displayName(label?: string): string {
  if (!label) return "Usuario";
  return label.replace(/^Bienvenido,?\s*/i, "").trim() || "Usuario";
}

function initialOf(label?: string): string {
  return (displayName(label)[0] ?? "U").toUpperCase();
}

export function Topbar({ userLabel, onMenuClick, railCollapsed = false, onToggleRail }: TopbarProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/patients?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[96rem] items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 md:gap-4 md:px-8 lg:px-10 xl:px-12">
        {/* Left: menu button (mobile/tablet) + breadcrumbs. The button lives in the flow, never over content. */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Abrir menú de navegación"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 md:hidden"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          {onToggleRail ? <SidebarRailToggle collapsed={railCollapsed} onToggle={onToggleRail} /> : null}
          <div className="min-w-0 flex-1">
            <Breadcrumbs />
          </div>
        </div>

        {/* Right: search + command palette + user */}
        <div className="flex shrink-0 items-center gap-2">
          <form onSubmit={onSearchSubmit} className="hidden sm:block" role="search">
            <label htmlFor="topbar-search" className="sr-only">
              Buscar paciente por nombre o cédula
            </label>
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="topbar-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar paciente…"
                className="h-9 w-52 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all focus:w-64 focus:border-brand/40 focus:bg-white focus:ring-2 focus:ring-brand/10"
              />
            </div>
          </form>

          <ThemeToggle />

          <div className="flex items-center gap-3 pl-1">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-slate-800">{displayName(userLabel)}</p>
              <p className="text-xs font-medium leading-tight text-slate-500">Panel interno</p>
            </div>
            <UserMenu
              displayName={displayName(userLabel)}
              initial={initialOf(userLabel)}
              onLogout={handleLogout}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
