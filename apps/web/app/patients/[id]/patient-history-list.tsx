"use client";

import { useState } from "react";
import Link from "next/link";

import { formatClinicDay, formatClinicTime } from "@/lib/datetime";
import { PATIENT_TIMELINE_EVENT_TYPE } from "@/lib/patient-timeline";

import { buildMeasurementDetailHref, type PatientTimelineItem } from "./patient-detail-helpers";
import { describeTimelineEvent, groupTimelineByDay, limitTimelineGroups } from "./patient-detail-summary";

const VISIBLE_EVENTS = 8;

function dotClass(type: string): string {
  if (type === PATIENT_TIMELINE_EVENT_TYPE.MEASUREMENT_COMPLETED) return "bg-emerald-500";
  if (type === PATIENT_TIMELINE_EVENT_TYPE.MEASUREMENT_CREATED) return "bg-amber-500";
  if (type === PATIENT_TIMELINE_EVENT_TYPE.PATIENT_CREATED || type === PATIENT_TIMELINE_EVENT_TYPE.PATIENT_UPDATED) {
    return "bg-navy";
  }
  return "bg-slate-400";
}

/**
 * Compact clinical history: one line per event, grouped by day. Only the latest events show at first;
 * the rest open inside a scrollable area so the page never grows with the patient's history.
 */
export function PatientHistoryList({
  patientId,
  timeline,
  limit = VISIBLE_EVENTS,
}: {
  patientId: string;
  timeline: PatientTimelineItem[];
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  if (timeline.length === 0) {
    return <p className="text-sm text-slate-500">Todavía no hay eventos clínicos para mostrar.</p>;
  }

  const allGroups = groupTimelineByDay(timeline, formatClinicDay);
  const { groups, hiddenCount } = expanded
    ? { groups: allGroups, hiddenCount: 0 }
    : limitTimelineGroups(allGroups, limit);
  const canCollapse = expanded && timeline.length > limit;

  return (
    <div className="grid gap-2">
      <div className={expanded ? "max-h-96 overflow-y-auto pr-1" : undefined}>
        <ol className="grid gap-3">
          {groups.map((group) => (
            <li key={group.dayLabel}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{group.dayLabel}</p>
              <ol className="mt-1 grid gap-1">
                {group.events.map((event) => (
                  <li key={event.id} className="flex items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-slate-50">
                    <span className={`size-2 shrink-0 rounded-full ${dotClass(event.type)}`} aria-hidden="true" />
                    <time dateTime={event.occurredAt} className="w-[4.5rem] shrink-0 text-xs tabular-nums text-slate-500">
                      {formatClinicTime(event.occurredAt)}
                    </time>
                    <span className="min-w-0 flex-1 truncate text-slate-800" title={describeTimelineEvent(event)}>
                      {describeTimelineEvent(event)}
                    </span>
                    {event.measurementId ? (
                      <Link
                        className="shrink-0 text-xs font-semibold text-brand hover:underline"
                        href={buildMeasurementDetailHref(patientId, event.measurementId)}
                        aria-label={`Ver detalle de medición: ${event.title}`}
                      >
                        Ver
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      </div>
      {hiddenCount > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="justify-self-start text-sm font-semibold text-brand hover:underline"
        >
          Ver {hiddenCount} más
        </button>
      ) : null}
      {canCollapse ? (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="justify-self-start text-sm font-semibold text-brand hover:underline"
        >
          Ver menos
        </button>
      ) : null}
    </div>
  );
}
