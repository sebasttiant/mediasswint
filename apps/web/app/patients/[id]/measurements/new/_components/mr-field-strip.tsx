"use client";

import type { MrFieldStripItem } from "../../measurements-ui";

export type { MrFieldStripItem };

type MrFieldStripProps = {
  items: ReadonlyArray<MrFieldStripItem>;
  valuesByKey: Record<string, string>;
  errorsByKey?: Record<string, string>;
  activeFieldKey?: string | null;
  onFocus?: (key: string) => void;
  onChange: (key: string, value: string) => void;
};

export function mrFieldInputId(key: string): string {
  return `mr-field-${key}`;
}

export function focusMrField(key: string, doc: Pick<Document, "getElementById"> | null): void {
  const input = doc?.getElementById(mrFieldInputId(key));
  if (input instanceof Object && typeof input.focus === "function") input.focus();
}

const SIDE_ORDER = ["right", "left"] as const;
const SIDE_TITLE: Readonly<Record<(typeof SIDE_ORDER)[number], string>> = {
  right: "Lado derecho",
  left: "Lado izquierdo",
};

type Kind = "circumference" | "distance" | "other";

function itemKind(item: MrFieldStripItem): Kind {
  if (item.endpoints) return "distance";
  if (item.station) return "circumference";
  return "other";
}

const KIND_TITLE: Readonly<Record<Kind, string>> = {
  circumference: "Contornos",
  distance: "Distancias",
  other: "Otras",
};

function shortLabel(item: MrFieldStripItem): string {
  if (item.station) return item.station;
  if (item.endpoints) return item.endpoints;
  return item.label;
}

function groupItems(items: ReadonlyArray<MrFieldStripItem>) {
  return SIDE_ORDER.map((side) => {
    const sideItems = items.filter((item) => item.side === side);
    const kinds: Kind[] = ["circumference", "distance", "other"];
    const blocks = kinds
      .map((kind) => ({
        kind,
        items: sideItems.filter((item) => itemKind(item) === kind),
      }))
      .filter((block) => block.items.length > 0);
    return { side, blocks };
  }).filter((group) => group.blocks.length > 0);
}

export function MrFieldStrip({
  items,
  valuesByKey,
  errorsByKey = {},
  activeFieldKey = null,
  onFocus,
  onChange,
}: MrFieldStripProps) {
  const groups = groupItems(items);

  return (
    <section aria-label="Medidas media a la rodilla" className="flex min-h-0 flex-col">
      <div className="flex flex-col gap-3 p-2 sm:p-2.5">
        {groups.map(({ side, blocks }) => (
          <div key={side} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <header className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 px-3 py-1.5">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-700">
                {SIDE_TITLE[side]}
              </h3>
            </header>

            {blocks.map(({ kind, items: blockItems }) => (
              <div key={`${side}-${kind}`} className="border-b border-slate-100 last:border-b-0">
                <p className="bg-slate-50/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {KIND_TITLE[kind]}
                </p>
                <ul className="divide-y divide-slate-100">
                  {blockItems.map((item) => {
                    const value = valuesByKey[item.key] ?? "";
                    const isFilled = value.trim().length > 0;
                    const isActive = item.key === activeFieldKey;
                    const error = errorsByKey[item.key];
                    const inputId = mrFieldInputId(item.key);

                    return (
                      <li
                        key={item.key}
                        data-mr-field-key={item.key}
                        data-mr-field-state={isActive ? "active" : isFilled ? "filled" : "pending"}
                        className={`px-2.5 py-1.5 ${
                          isActive ? "bg-brand/5" : isFilled ? "bg-emerald-50/40" : "bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={inputId}
                            className="min-w-0 flex-1 truncate text-[12px] font-medium text-slate-700"
                            title={item.label}
                          >
                            {shortLabel(item)}
                          </label>
                          <input
                            id={inputId}
                            type="number"
                            inputMode="decimal"
                            min={item.minValue}
                            max={item.maxValue}
                            step="0.1"
                            value={value}
                            aria-label={item.label}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={error ? `${inputId}-error` : undefined}
                            onFocus={() => onFocus?.(item.key)}
                            onChange={(event) => {
                              onFocus?.(item.key);
                              onChange(item.key, event.target.value);
                            }}
                            className={`h-8 w-[4.5rem] shrink-0 rounded-md border px-2 text-center font-mono text-sm outline-none ${
                              error
                                ? "border-red-400 bg-red-50"
                                : isActive
                                  ? "border-brand bg-white ring-2 ring-brand/15"
                                  : isFilled
                                    ? "border-emerald-300 bg-white"
                                    : "border-slate-200 bg-white focus:border-brand focus:ring-2 focus:ring-brand/15"
                            }`}
                          />
                          <span className="w-6 shrink-0 text-[11px] text-slate-400">{item.unit}</span>
                        </div>
                        {error ? (
                          <p id={`${inputId}-error`} className="mt-0.5 text-[11px] text-red-600">
                            {error}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
