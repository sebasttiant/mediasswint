import type { ReactNode } from "react";

import { cn } from "./cn";

export function StatCard({
  icon,
  iconClassName = "bg-slate-100 text-slate-600",
  label,
  value,
  className,
}: {
  icon?: ReactNode;
  iconClassName?: string;
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl bg-white px-3.5 py-3.5 shadow-sm ring-1 ring-slate-200/70 sm:px-5 sm:py-4",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p className="text-[13px] font-medium leading-snug text-slate-500 sm:text-sm">{label}</p>
        {icon ? (
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 sm:rounded-2xl",
              iconClassName,
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-2.5 font-display text-[1.6rem] sm:mt-3 sm:text-[1.85rem] font-bold leading-none tracking-tight tabular-nums text-slate-900">
        {value}
      </p>
    </div>
  );
}
