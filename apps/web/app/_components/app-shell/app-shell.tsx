"use client";

import { useCallback, useState, type ReactNode } from "react";

import type { UserRole } from "@/lib/auth-edge";

import { PageHeader, type PageHeaderVariant } from "../ui/page-header";
import { CommandPalette } from "./command-palette";
import { Sidebar } from "./sidebar";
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
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar userLabel={userLabel} onMenuClick={() => setMobileNavOpen(true)} />

        <main className="flex-1">
          <div className="mx-auto w-full max-w-[96rem] animate-[fade-rise_420ms_ease-out_both] space-y-8 px-4 py-6 sm:px-6 md:px-8 lg:px-10 xl:px-12">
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
