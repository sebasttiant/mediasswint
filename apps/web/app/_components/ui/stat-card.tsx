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
        "rounded-2xl bg-white px-5 py-4 shadow-sm ring-1 ring-slate-200/70",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {icon ? (
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl",
              iconClassName,
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-3 font-display text-[1.85rem] font-bold leading-none tracking-tight tabular-nums text-slate-900">
        {value}
      </p>
    </div>
  );
}
