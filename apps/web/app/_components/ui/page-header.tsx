import type { ReactNode } from "react";

import { cn } from "./cn";

export type PageHeaderVariant = "plain" | "band";

/**
 * `plain` is the default header. `band` is the Torre-style strip for data-heavy modules:
 * a brand-navy plane that gives the module an identity without taking much vertical space.
 */
export function PageHeader({
  title,
  subtitle,
  kicker,
  actions,
  className,
  variant = "plain",
}: {
  title: string;
  subtitle?: string;
  kicker?: string;
  actions?: ReactNode;
  className?: string;
  variant?: PageHeaderVariant;
}) {
  if (variant === "band") {
    return (
      <div
        data-variant="band"
        className={cn(
          "flex flex-col gap-4 rounded-card bg-gradient-to-br from-navy via-navy-soft to-brand-strong px-5 py-5 text-white shadow-elevated sm:flex-row sm:items-end sm:justify-between md:px-7 md:py-6",
          className,
        )}
      >
        <div className="min-w-0">
          {kicker ? (
            <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.16em] text-white/70">{kicker}</p>
          ) : null}
          <h1 className="font-display text-[1.5rem] font-semibold leading-tight tracking-tight text-white md:text-[1.875rem]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/80 md:text-base">{subtitle}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-card bg-white/10 p-2 ring-1 ring-white/20">
            {actions}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-variant="plain"
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {kicker ? (
          <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.16em] text-brand/80">
            {kicker}
          </p>
        ) : null}
        <h1 className="font-display text-[1.875rem] font-semibold leading-tight tracking-tight text-slate-900 md:text-[2.375rem]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-500 md:text-lg">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}
