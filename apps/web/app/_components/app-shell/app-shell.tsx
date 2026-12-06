"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import type { UserRole } from "@/lib/auth-edge";

import { PageHeader, type PageHeaderVariant } from "../ui/page-header";
import { CommandPalette } from "./command-palette";
import { Sidebar } from "./sidebar";
import {
  SIDEBAR_RAIL_STORAGE_KEY,
  parseRailPreference,
  serializeRailPreference,
} from "./sidebar-rail";
import { Topbar } from "./topbar";
import { useCommandPalette } from "./use-command-palette";
import { useRecentItems } from "./use-recent-items";

type AppShellProps = {
  children: ReactNode;
  currentPath?: string;
  title: string;
  kicker: string;
  description?: string;
  userLabel?: string;
  actions?: ReactNode;
  role?: UserRole;
  /** Modules the signed-in user may open; omitted = profile defaults (see lib/access/policy.ts). */
  modules?: readonly string[];
  /** `band` for data-heavy modules (Torre-style strip); `plain` keeps the default header. */
  headerVariant?: PageHeaderVariant;
};

export function AppShell({
  actions,
  children,
  description,
  headerVariant = "plain",
  kicker,
  role,
  modules,
  title,
  userLabel,
}: AppShellProps) {
  const { inputRef, open, setOpen } = useCommandPalette();
  const { items: recentItems } = useRecentItems();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const [railCollapsed, setRailCollapsed] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRailCollapsed(parseRailPreference(localStorage.getItem(SIDEBAR_RAIL_STORAGE_KEY)));
    } catch {
      /* storage unavailable: keep the expanded default */
    }
  }, []);

  function toggleRail() {
    const next = !railCollapsed;
    setRailCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_RAIL_STORAGE_KEY, serializeRailPreference(next));
    } catch {
      /* the layout still changes for this page */
    }
  }

  return (
    <div className="flex min-h-dvh bg-transparent">
      <Sidebar
        role={role}
        modules={modules}
        recentItems={recentItems}
        onCommandPaletteOpen={() => {
          setMobileNavOpen(false);
          setOpen(true);
        }}
        mobileOpen={mobileNavOpen}
        onMobileClose={closeMobileNav}
        collapsed={railCollapsed}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          userLabel={userLabel}
          onMenuClick={() => setMobileNavOpen(true)}
          railCollapsed={railCollapsed}
          onToggleRail={toggleRail}
        />

        <main className="flex-1">
          <div className="mx-auto w-full max-w-[96rem] animate-[fade-rise_420ms_ease-out_backwards] space-y-8 px-4 py-6 sm:px-6 md:px-8 lg:px-10 xl:px-12">
            <PageHeader
              title={title}
              subtitle={description}
              kicker={kicker}
              actions={actions}
              variant={headerVariant}
            />
            {children}
          </div>
        </main>
      </div>

      <CommandPalette open={open} onClose={() => setOpen(false)} inputRef={inputRef} />
    </div>
  );
}
