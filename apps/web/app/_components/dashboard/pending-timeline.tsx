import type { DashboardPendingWorkItem } from "@/lib/dashboard";

import { Badge, type BadgeVariant } from "../ui/badge";
import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";

type PendingTimelineProps = {
  items: DashboardPendingWorkItem[];
};

const KIND_BADGE: Record<string, { label: string; variant: BadgeVariant }> = {
  PAYMENT: { label: "Cobro", variant: "warning" },
  PRODUCTION: { label: "Producción", variant: "neutral" },
  MEASUREMENT: { label: "Medición", variant: "brand" },
};

function timeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMins = Math.floor(diffMs / (1000 * 60));

  if (diffDays > 0) return `hace ${diffDays}d`;
  if (diffHours > 0) return `hace ${diffHours}h`;
  if (diffMins > 0) return `hace ${diffMins}m`;
  return "ahora";
}

export function PendingTimeline({ items }: PendingTimelineProps) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="No hay trabajo pendiente"
        hint="Cuando haya saldos, producción o mediciones por continuar, aparecen acá."
      />
    );
  }

  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item) => {
        const badge = KIND_BADGE[item.kind] ?? { label: item.kind, variant: "neutral" as BadgeVariant };

        return (
          <li key={item.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={badge.variant}>{badge.label}</Badge>
                <span className="text-xs text-slate-400">{timeAgo(item.createdAt)}</span>
              </div>
              <p className="text-base font-semibold text-slate-900">{item.title}</p>
              <p className="text-sm leading-relaxed text-slate-500">{item.description}</p>
            </div>
            <Button href={item.href} variant="link" size="sm" className="self-start sm:self-center">
              {item.actionLabel} →
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
