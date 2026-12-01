"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Menu, Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import type { UserRole } from "@/lib/auth-edge";

import { BrandLockup } from "../brand/brand-mark";
import {
  APP_SHELL_NAVIGATION,
  buildAppShellAriaLabel,
  buildAppShellNavGroups,
  findAppShellActiveItem,
} from "./navigation";
import { RecentItems } from "./recent-items";
import type { RecentItem } from "./use-recent-items";

type SidebarProps = {
  recentItems: RecentItem[];
  onCommandPaletteOpen: () => void;
  role?: UserRole;
};

export function Sidebar({ onCommandPaletteOpen, recentItems, role }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const activeItem = findAppShellActiveItem(pathname) ?? APP_SHELL_NAVIGATION[0]!;
  const navGroups = buildAppShellNavGroups(role);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on navigation
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileOpen(false);
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const content = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="border-b border-white/10 px-5 py-5">
        <BrandLockup inverted variant="compact" />
      </div>

      {/* Command palette trigger */}
      <div className="px-3 pt-4">
        <button
          onClick={onCommandPaletteOpen}
          aria-label="Abrir paleta de comandos (Ctrl+K)"
          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-white/70 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10">
            <Search size={14} strokeWidth={1.75} className="shrink-0" />
          </span>
          <span className="flex-1 truncate text-left text-sm">Buscar o ir a…</span>
          <kbd className="hidden rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/45 sm:inline">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Módulos" className="flex-1 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.label} className="mb-6 last:mb-0">
            <p className="px-3 pb-2 text-[10px] font-black uppercase tracking-widest text-white/45">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = item.key === activeItem.key;
                const Icon = item.icon;

                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={buildAppShellAriaLabel(item, active)}
                    className={`flex min-h-[46px] items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-colors ${
                      active
                        ? "bg-brand font-semibold text-white shadow-[0_10px_22px_rgba(179,3,3,0.3)]"
                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active ? "bg-white/15 text-white" : "bg-white/5 text-slate-300"
                      }`}
                    >
                      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="flex-1 truncate font-medium">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        <RecentItems items={recentItems} />
      </nav>

      {/* Footer */}
      <div className="space-y-1 border-t border-white/10 p-3">
        <button
          onClick={handleLogout}
          className="flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
        >
          <LogOut size={16} className="shrink-0" aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className="hidden h-screen w-[280px] shrink-0 flex-col bg-navy md:flex"
        style={{ position: "sticky", top: 0, alignSelf: "start", height: "100dvh" }}
        aria-label="Navegación principal"
      >
        {content}
      </aside>

      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        aria-label="Abrir menú de navegación"
        className="fixed left-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-card md:hidden"
      >
        <Menu size={18} />
      </button>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="overlay"
              className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-sm md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              key="drawer"
              className="fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col bg-navy shadow-elevated md:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              aria-label="Navegación principal (móvil)"
            >
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar menú"
                className="absolute right-3 top-3 z-10 rounded-lg p-2 text-white/60 hover:text-white"
              >
                <X size={18} />
              </button>
              {content}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
