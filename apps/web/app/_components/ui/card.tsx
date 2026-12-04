import type { ReactNode } from "react";

import { cn } from "./cn";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[1.35rem] bg-white shadow-sm ring-1 ring-slate-200/70",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  action,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 pb-1 pt-5",
        className,
      )}
    >
      <h2 className="min-w-0 font-display text-lg font-semibold leading-snug tracking-tight text-slate-900">
        {title}
      </h2>
      {action ? <div className="w-full shrink-0 sm:w-auto">{action}</div> : null}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("p-6 pt-4", className)}>{children}</div>;
}
