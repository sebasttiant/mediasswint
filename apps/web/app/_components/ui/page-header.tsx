import type { ReactNode } from "react";

import { cn } from "./cn";

export function PageHeader({
  title,
  subtitle,
  kicker,
  actions,
  className,
}: {
  title: string;
  subtitle?: string;
  kicker?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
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
        <h1 className="font-display text-[1.75rem] font-bold tracking-tight text-slate-900 md:text-[2rem]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-500">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}
