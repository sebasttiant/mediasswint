"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { TemplateSnapshot } from "@/lib/measurements";
import {
  measurementRangeHint,
  softOutOfRangeMessage,
} from "@/lib/measurement-range-hint";

import { buildMrFields, buildMrFieldStripItems } from "../../measurements-ui";
import { focusMrField, MrFieldStrip } from "./mr-field-strip";
import {
  firstEmptyMrGuideFieldKey,
  MrGuide,
  nextMrGuideFieldKey,
  type MrGuideSide,
} from "./mr-guide";

type MrShellLayoutProps = {
  snapshot: TemplateSnapshot;
  valuesByKey: Record<string, string>;
  errorsByKey?: Record<string, string>;
  activeFieldKey: string | null;
  onFocus: (key: string) => void;
  onMarkerActivate: (key: string) => void;
  onChange: (key: string, value: string) => void;
  footer?: ReactNode;
};

function isFilled(value: string | undefined): boolean {
  return (value ?? "").trim().length > 0;
}

function sideFromFieldKey(
  fields: ReturnType<typeof buildMrFields>,
  key: string | null,
): MrGuideSide | null {
  if (!key) return null;
  const field = fields.find((entry) => entry.key === key);
  const side = field?.metadata.side;
  return side === "right" || side === "left" ? side : null;
}

const LEG_TABS: ReadonlyArray<{ side: MrGuideSide; label: string }> = [
  { side: "right", label: "Pierna derecha" },
  { side: "left", label: "Pierna izquierda" },
];

export function MrShellLayout({
  snapshot,
  valuesByKey,
  errorsByKey,
  activeFieldKey,
  onFocus,
  onMarkerActivate,
  onChange,
  footer,
}: MrShellLayoutProps) {
  const fields = buildMrFields(snapshot);
  const [legSide, setLegSide] = useState<MrGuideSide>("right");

  const stripItems = useMemo(
    () =>
      buildMrFieldStripItems(snapshot).filter(
        (item) => item.side === legSide && Boolean(item.station),
      ),
    [snapshot, legSide],
  );

  useEffect(() => {
    const fromActive = sideFromFieldKey(fields, activeFieldKey);
    if (fromActive) setLegSide(fromActive);
  }, [activeFieldKey, fields]);

  // Start measuring the first empty contorno so the tape is ready immediately.
  useEffect(() => {
    if (activeFieldKey) return;
    if (fields.length === 0) return;
    const nextKey = firstEmptyMrGuideFieldKey(fields, valuesByKey, legSide);
    if (!nextKey) return;
    onMarkerActivate(nextKey);
    onFocus(nextKey);
  }, [activeFieldKey, fields, valuesByKey, legSide, onMarkerActivate, onFocus]);

  if (fields.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <p
          role="status"
          className="m-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          Esta sesión no tiene medidas utilizables. Regenerá la plantilla antes de continuar.
        </p>
        {footer}
      </div>
    );
  }

  const markerIdByKey = new Map(
    fields.map((f) => [f.key, typeof f.metadata.markerId === "string" ? f.metadata.markerId : null]),
  );
  const activeMarkerId = activeFieldKey ? (markerIdByKey.get(activeFieldKey) ?? null) : null;

  const activeField = activeFieldKey
    ? fields.find((field) => field.key === activeFieldKey) ?? null
    : null;

  const activeHint = activeField
    ? measurementRangeHint(
        valuesByKey[activeField.key],
        activeField.minValue,
        activeField.maxValue,
        activeField.unit,
      )
    : { kind: "empty" as const };
  const activeOutOfRange = activeHint.kind === "out_of_range";

  const filledOnLeg = stripItems.filter((item) => isFilled(valuesByKey[item.key])).length;
  const totalOnLeg = stripItems.length;
  const activeStepIndex = Math.max(
    0,
    stripItems.findIndex((item) => item.key === activeFieldKey),
  );
  const stepNumber = activeFieldKey ? activeStepIndex + 1 : 0;

  function activate(key: string) {
    onMarkerActivate(key);
    onFocus(key);
  }

  useEffect(() => {
    if (!activeFieldKey || typeof document === "undefined") return;
    const active = document.activeElement;
    // Keep focus if the user is already typing in a guide cuadro.
    if (active instanceof HTMLElement && active.closest("[data-mr-guide='true']")) return;
    const sticky = document.getElementById(`mr-active-${activeFieldKey}`);
    if (sticky instanceof HTMLElement) {
      sticky.focus();
      return;
    }
    focusMrField(activeFieldKey, document);
  }, [activeFieldKey]);

  function selectLeg(side: MrGuideSide) {
    setLegSide(side);
    const nextKey = firstEmptyMrGuideFieldKey(fields, valuesByKey, side);
    if (nextKey) activate(nextKey);
  }

  function commitValue(key: string, value: string) {
    onChange(key, value);
  }

  function advanceFrom(key: string) {
    const nextKey = nextMrGuideFieldKey(fields, valuesByKey, key, legSide);
    if (nextKey) activate(nextKey);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 gap-1 border-b border-slate-200 bg-white p-2 sm:gap-2 sm:px-4">
        {LEG_TABS.map((tab) => {
          const selected = tab.side === legSide;
          const count = buildMrFieldStripItems(snapshot).filter(
            (item) => item.side === tab.side && Boolean(item.station) && isFilled(valuesByKey[item.key]),
          ).length;
          const total = 7;
          return (
            <button
              key={tab.side}
              type="button"
              onClick={() => selectLeg(tab.side)}
              aria-pressed={selected}
              className={`min-h-12 flex-1 rounded-xl px-3 py-2.5 text-sm font-bold transition-colors sm:text-base ${
                selected
                  ? "bg-brand text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <span className="block">{tab.label}</span>
              <span className={`block text-[11px] font-semibold ${selected ? "text-white/85" : "text-slate-500"}`}>
                {count}/{total} contornos
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)] lg:overflow-hidden">
        <div className="flex flex-col bg-slate-50 px-2 py-3 sm:px-4 sm:py-4 lg:overflow-y-auto">
          <div className="mx-auto w-full max-w-xl space-y-3 overflow-visible rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
            <ol
              className="flex items-center justify-center gap-1.5 px-1"
              aria-label={`Progreso ${filledOnLeg} de ${totalOnLeg} contornos`}
            >
              {stripItems.map((item, index) => {
                const filled = isFilled(valuesByKey[item.key]);
                const current = item.key === activeFieldKey;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => activate(item.key)}
                      aria-label={item.label}
                      aria-current={current ? "step" : undefined}
                      className={`block h-2.5 rounded-full transition-all ${
                        current
                          ? "w-6 bg-brand"
                          : filled
                            ? "w-2.5 bg-mint-600"
                            : "w-2.5 bg-slate-200 hover:bg-slate-300"
                      }`}
                    />
                    <span className="sr-only">
                      {index + 1}. {item.label}
                    </span>
                  </li>
                );
              })}
            </ol>

            <MrGuide
              side={legSide}
              fields={fields}
              valuesByKey={valuesByKey}
              activeMarkerId={activeMarkerId}
              onMarkerActivate={activate}
              onValueChange={onChange}
            />

            <div
              className={`sticky bottom-2 z-10 rounded-2xl border bg-white/97 p-3.5 shadow-elevated backdrop-blur sm:static sm:shadow-card sm:backdrop-blur-none ${
                activeOutOfRange ? "border-amber-400/80" : "border-brand/35"
              }`}
            >
              {activeField ? (
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[11px] font-bold uppercase tracking-[0.14em] ${
                          activeOutOfRange ? "text-amber-700" : "text-brand"
                        }`}
                      >
                        Paso {stepNumber}/{totalOnLeg} · cinta activa
                      </p>
                      <p className="truncate text-base font-semibold text-slate-900 sm:text-sm">
                        {activeField.label}
                      </p>
                      <p className="text-xs text-slate-500">
                        {activeField.minValue}–{activeField.maxValue} {activeField.unit} · Enter para
                        siguiente
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id={`mr-active-${activeField.key}`}
                        type="number"
                        inputMode="decimal"
                        enterKeyHint="next"
                        step="0.1"
                        min={activeField.minValue}
                        max={activeField.maxValue}
                        value={valuesByKey[activeField.key] ?? ""}
                        onChange={(event) => commitValue(activeField.key, event.target.value)}
                        onFocus={() => onFocus(activeField.key)}
                        onBlur={() => {
                          if (isFilled(valuesByKey[activeField.key])) advanceFrom(activeField.key);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter") return;
                          event.preventDefault();
                          if (isFilled(valuesByKey[activeField.key])) advanceFrom(activeField.key);
                        }}
                        className={`h-14 w-full min-w-[7rem] flex-1 rounded-xl border-2 bg-white px-3 text-center font-display text-3xl font-bold text-slate-900 outline-none sm:h-12 sm:w-36 sm:flex-none sm:text-2xl ${
                          activeOutOfRange
                            ? "border-amber-500 focus:ring-2 focus:ring-amber-400/40"
                            : "border-brand focus:ring-2 focus:ring-brand/30"
                        }`}
                        aria-label={activeField.label}
                        aria-invalid={activeOutOfRange || undefined}
                        aria-describedby={
                          activeOutOfRange ? `mr-range-hint-${activeField.key}` : undefined
                        }
                        autoComplete="off"
                      />
                      <span className="shrink-0 text-sm font-semibold text-slate-600">
                        {activeField.unit}
                      </span>
                    </div>
                  </div>
                  {activeOutOfRange ? (
                    <p
                      id={`mr-range-hint-${activeField.key}`}
                      role="status"
                      className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200"
                    >
                      {softOutOfRangeMessage(
                        activeField.minValue,
                        activeField.maxValue,
                        activeField.unit,
                      )}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-center text-sm text-slate-500">
                  Tocá un punto de la pierna o un cuadro del formato.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="min-h-0 border-t border-slate-200 bg-slate-50 pb-24 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:pb-0">
          <MrFieldStrip
            items={stripItems}
            valuesByKey={valuesByKey}
            errorsByKey={errorsByKey}
            activeFieldKey={activeFieldKey}
            onFocus={onFocus}
            onChange={commitValue}
          />
        </div>
      </div>
      {footer}
    </div>
  );
}
