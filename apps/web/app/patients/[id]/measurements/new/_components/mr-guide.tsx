"use client";

import { measurementRangeHint } from "@/lib/measurement-range-hint";
import type { MrTemplateField } from "@/lib/mr-template";
import { buildMrTemplate, MR_STATIONS, type MrStationId } from "@/lib/mr-template";

/**
 * Paper-exact MR guide: one leg at a time (derecha | izquierda).
 * Base = intact original measure art (borders never rebuilt).
 * Pending stations: hide patch turns the band back into paper and redraws the outline.
 * Active: no patch — original paper red shows through.
 * Filled: mint patch over that station’s red.
 */

export type MrGuideSide = "right" | "left";

/** Intact paper figure (label wiped only). Both legs share it. */
const FIGURE = {
  src: "/format-refs/mr-leg-right-base.png?v=paper16",
  width: 604,
  height: 607,
} as const;

const BRAND_RED = "#b30303";
const PAPER_TAPE_VERSION = "paper15";

/** Leg tap zones from measure.png red endpoints — mapping only, not drawn. */
const PAPER_TAPES = {
  belowKnee: { tapeOuter: 0.253, tapeInner: 0.457 },
  calfMax: { tapeOuter: 0.214, tapeInner: 0.439 },
  calfStart: { tapeOuter: 0.268, tapeInner: 0.416 },
  aboveAnkle: { tapeOuter: 0.291, tapeInner: 0.402 },
  heelAnkle: {
    tapeOuter: 0.225,
    tapeInner: 0.391,
    tapeX0: 0.225,
    tapeY0: 0.723,
    tapeX1: 0.391,
    tapeY1: 0.705,
  },
  empeine: {
    tapeOuter: 0.288,
    tapeInner: 0.406,
    tapeX0: 0.288,
    tapeY0: 0.848,
    tapeX1: 0.406,
    tapeY1: 0.814,
  },
  toeRoot: {
    tapeOuter: 0.346,
    tapeInner: 0.444,
    tapeX0: 0.346,
    tapeY0: 0.942,
    tapeX1: 0.444,
    tapeY1: 0.901,
  },
} as const;

type PaperStation = keyof typeof PAPER_TAPES;

/** Paper patch for pending stations: removes the band red and keeps the silhouette continuous. */
const PAPER_TAPE_HIDE_SRC: Record<PaperStation, string> = {
  belowKnee: `/format-refs/mr-leg-right-tape-belowKnee-hide.png?v=${PAPER_TAPE_VERSION}`,
  calfMax: `/format-refs/mr-leg-right-tape-calfMax-hide.png?v=${PAPER_TAPE_VERSION}`,
  calfStart: `/format-refs/mr-leg-right-tape-calfStart-hide.png?v=${PAPER_TAPE_VERSION}`,
  aboveAnkle: `/format-refs/mr-leg-right-tape-aboveAnkle-hide.png?v=${PAPER_TAPE_VERSION}`,
  heelAnkle: `/format-refs/mr-leg-right-tape-heelAnkle-hide.png?v=${PAPER_TAPE_VERSION}`,
  empeine: `/format-refs/mr-leg-right-tape-empeine-hide.png?v=${PAPER_TAPE_VERSION}`,
  toeRoot: `/format-refs/mr-leg-right-tape-toeRoot-hide.png?v=${PAPER_TAPE_VERSION}`,
};

/** Mint cover for filled (non-active) stations; black endpoints keep the silhouette. */
const PAPER_TAPE_FILLED_SRC: Record<PaperStation, string> = {
  belowKnee: `/format-refs/mr-leg-right-tape-belowKnee-filled.png?v=${PAPER_TAPE_VERSION}`,
  calfMax: `/format-refs/mr-leg-right-tape-calfMax-filled.png?v=${PAPER_TAPE_VERSION}`,
  calfStart: `/format-refs/mr-leg-right-tape-calfStart-filled.png?v=${PAPER_TAPE_VERSION}`,
  aboveAnkle: `/format-refs/mr-leg-right-tape-aboveAnkle-filled.png?v=${PAPER_TAPE_VERSION}`,
  heelAnkle: `/format-refs/mr-leg-right-tape-heelAnkle-filled.png?v=${PAPER_TAPE_VERSION}`,
  empeine: `/format-refs/mr-leg-right-tape-empeine-filled.png?v=${PAPER_TAPE_VERSION}`,
  toeRoot: `/format-refs/mr-leg-right-tape-toeRoot-filled.png?v=${PAPER_TAPE_VERSION}`,
};

type HitBox = {
  markerId: string;
  side: MrGuideSide;
  station: PaperStation;
  cx: number;
  cy: number;
  wPx: number;
  hPx: number;
  /** Tap hit span on the leg (figure-width fractions from measure). */
  tapeOuter: number;
  tapeInner: number;
  tapeX0?: number;
  tapeY0?: number;
  tapeX1?: number;
  tapeY1?: number;
};

const HIT_BOXES: readonly HitBox[] = (
  [
    ["right", "belowKnee", 0.5691, 0.0687, 55, 44],
    ["right", "calfMax", 0.5691, 0.2263, 55, 44],
    ["right", "calfStart", 0.5691, 0.4487, 55, 44],
    ["right", "aboveAnkle", 0.5691, 0.5764, 55, 43],
    ["right", "heelAnkle", 0.5691, 0.7147, 55, 43],
    ["right", "empeine", 0.5691, 0.8085, 55, 44],
    ["right", "toeRoot", 0.5691, 0.8965, 55, 43],
    ["left", "belowKnee", 0.5691, 0.0687, 55, 44],
    ["left", "calfMax", 0.5691, 0.2263, 55, 44],
    ["left", "calfStart", 0.5691, 0.4487, 55, 44],
    ["left", "aboveAnkle", 0.5691, 0.5764, 55, 43],
    ["left", "heelAnkle", 0.5691, 0.7147, 55, 43],
    ["left", "empeine", 0.5691, 0.8085, 55, 44],
    ["left", "toeRoot", 0.5691, 0.8965, 55, 43],
  ] as const
).map(([side, station, cx, cy, wPx, hPx]) => ({
  side,
  station,
  markerId: `${side}-${station}-circumference`,
  cx,
  cy,
  wPx,
  hPx,
  ...PAPER_TAPES[station],
}));
const HIT_BY_MARKER = new Map(HIT_BOXES.map((hit) => [hit.markerId, hit]));

type MrGuideField = Pick<MrTemplateField, "key" | "label" | "minValue" | "maxValue"> & {
  metadata: unknown;
};

export type MrGuideProps = {
  side: MrGuideSide;
  fields?: ReadonlyArray<MrGuideField>;
  valuesByKey?: Record<string, string>;
  activeMarkerId?: string | null;
  onMarkerActivate?: (key: string) => void;
  onValueChange?: (key: string, value: string) => void;
};

const CANONICAL = buildMrTemplate().sections.flatMap((s) => s.fields);

type Slot = {
  key: string;
  markerId: string;
  label: string;
  hit: HitBox;
  minValue: number;
  maxValue: number;
};

function isStationId(value: unknown): value is MrStationId {
  return typeof value === "string" && MR_STATIONS.some((station) => station.id === value);
}

function markerOrderForSide(side: MrGuideSide): readonly string[] {
  return HIT_BOXES.filter((hit) => hit.side === side).map((hit) => hit.markerId);
}

function resolveSlots(fields: ReadonlyArray<MrGuideField>, side: MrGuideSide): Slot[] {
  const byMarker = new Map<string, Slot>();
  for (const field of fields) {
    const meta = field.metadata;
    if (!meta || typeof meta !== "object") continue;
    const m = meta as Record<string, unknown>;
    if (m.layout !== "mr" || typeof m.markerId !== "string") continue;
    if (m.kind !== "circumference" || !isStationId(m.stationId)) continue;
    if (m.side !== side) continue;
    const hit = HIT_BY_MARKER.get(m.markerId);
    if (!hit || hit.side !== side) continue;
    byMarker.set(m.markerId, {
      key: field.key,
      markerId: m.markerId,
      label: field.label,
      hit,
      minValue: field.minValue,
      maxValue: field.maxValue,
    });
  }
  return markerOrderForSide(side)
    .map((id) => byMarker.get(id))
    .filter((slot): slot is Slot => Boolean(slot));
}

/** Next empty contorno on the same leg after `currentKey`. */
export function nextMrGuideFieldKey(
  fields: ReadonlyArray<MrGuideField>,
  valuesByKey: Record<string, string>,
  currentKey: string,
  side: MrGuideSide,
): string | null {
  const slots = resolveSlots(fields, side);
  if (slots.length === 0) return null;
  const start = Math.max(
    0,
    slots.findIndex((slot) => slot.key === currentKey),
  );
  for (let offset = 1; offset <= slots.length; offset += 1) {
    const slot = slots[(start + offset) % slots.length]!;
    if (!(valuesByKey[slot.key] ?? "").trim()) return slot.key;
  }
  return null;
}

export function firstEmptyMrGuideFieldKey(
  fields: ReadonlyArray<MrGuideField>,
  valuesByKey: Record<string, string>,
  side: MrGuideSide,
): string | null {
  const slots = resolveSlots(fields, side);
  for (const slot of slots) {
    if (!(valuesByKey[slot.key] ?? "").trim()) return slot.key;
  }
  return slots[0]?.key ?? null;
}

function isDiagonalTap(
  hit: HitBox,
): hit is HitBox & { tapeX0: number; tapeY0: number; tapeX1: number; tapeY1: number } {
  return (
    typeof hit.tapeX0 === "number" &&
    typeof hit.tapeY0 === "number" &&
    typeof hit.tapeX1 === "number" &&
    typeof hit.tapeY1 === "number"
  );
}

/**
 * Overlay on intact paper base:
 * - hide: pending bands back to paper, outline intact
 * - filled: mint cover for completed stations
 * Active station has no overlay — original paper red shows through.
 */
function PaperTape({ hit, tone }: { hit: HitBox; tone: "hide" | "filled" }) {
  const src = tone === "hide" ? PAPER_TAPE_HIDE_SRC[hit.station] : PAPER_TAPE_FILLED_SRC[hit.station];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={FIGURE.width}
      height={FIGURE.height}
      data-mr-active-tape={hit.markerId}
      data-mr-paper-station={hit.station}
      data-mr-tape-tone={tone}
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full select-none object-contain"
      draggable={false}
    />
  );
}

export function MrGuide({
  side,
  fields = CANONICAL,
  valuesByKey = {},
  activeMarkerId = null,
  onMarkerActivate,
  onValueChange,
}: MrGuideProps) {
  const slots = resolveSlots(fields, side);
  if (slots.length === 0) return null;

  const { width: W, height: H } = FIGURE;
  const sideLabel = side === "right" ? "derecha" : "izquierda";
  // Base shows all paper reds. Hide pending; mint-cover filled; leave active uncovered.
  const tapeOverlays: Array<{ slot: Slot; tone: "filled" | "hide" }> = [];
  for (const slot of slots) {
    const filled = (valuesByKey[slot.key] ?? "").trim().length > 0;
    const active = slot.markerId === activeMarkerId;
    if (active) continue;
    tapeOverlays.push({ slot, tone: filled ? "filled" : "hide" });
  }

  return (
    <div className="w-full overflow-visible" data-mr-guide="true" data-mr-side={side}>
      <div className="keep-light relative mx-auto w-full max-w-lg touch-manipulation overflow-visible">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={FIGURE.src}
          alt={`Formato media a la rodilla, pierna ${sideLabel}, con cuadros de contorno`}
          width={W}
          height={H}
          className="block h-auto w-full select-none"
          draggable={false}
        />

        {tapeOverlays.map(({ slot, tone }) => (
          <PaperTape key={`tape-${slot.markerId}-${tone}`} hit={slot.hit} tone={tone} />
        ))}

        {/* Tap the leg station itself to measure that contorno */}
        {slots.map((slot) => {
          if (isDiagonalTap(slot.hit)) {
            const dx = slot.hit.tapeX1 - slot.hit.tapeX0;
            const dy = slot.hit.tapeY1 - slot.hit.tapeY0;
            const midX = (slot.hit.tapeX0 + slot.hit.tapeX1) / 2;
            const midY = (slot.hit.tapeY0 + slot.hit.tapeY1) / 2;
            const lenPct = Math.round(Math.hypot(dx * 100, dy * 100 * (H / W)) * 100) / 100;
            const angleDeg = Math.round(((Math.atan2(dy * H, dx * W) * 180) / Math.PI) * 100) / 100;
            return (
              <button
                key={`tap-${slot.key}`}
                type="button"
                tabIndex={-1}
                aria-label={`Medir ${slot.label}`}
                data-mr-leg-tap={slot.markerId}
                onClick={() => onMarkerActivate?.(slot.key)}
                className="absolute z-[3] rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                style={{
                  left: `${midX * 100}%`,
                  top: `${midY * 100}%`,
                  width: `${lenPct}%`,
                  height: "3.2%",
                  transform: `translate(-50%, -50%) rotate(${angleDeg}deg)`,
                  cursor: "pointer",
                }}
              />
            );
          }
          const padY = 1.1;
          return (
            <button
              key={`tap-${slot.key}`}
              type="button"
              tabIndex={-1}
              aria-label={`Medir ${slot.label}`}
              data-mr-leg-tap={slot.markerId}
              onClick={() => onMarkerActivate?.(slot.key)}
              className="absolute z-[3] rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              style={{
                left: `${slot.hit.tapeOuter * 100}%`,
                width: `${(slot.hit.tapeInner - slot.hit.tapeOuter) * 100}%`,
                top: `${slot.hit.cy * 100 - padY}%`,
                height: `${padY * 2}%`,
                cursor: "pointer",
              }}
            />
          );
        })}

        {slots.map((slot) => {
          const raw = valuesByKey[slot.key] ?? "";
          const value = raw.trim();
          const isActive = slot.markerId === activeMarkerId;
          const isFilled = value.length > 0;
          const outOfRange =
            measurementRangeHint(raw, slot.minValue, slot.maxValue).kind === "out_of_range";
          const leftPct = (slot.hit.cx - slot.hit.wPx / (2 * W)) * 100;
          const topPct = (slot.hit.cy - slot.hit.hPx / (2 * H)) * 100;
          const widthPct = (slot.hit.wPx / W) * 100;
          const heightPct = (slot.hit.hPx / H) * 100;

          const color = outOfRange
            ? "#b45309"
            : isActive
              ? BRAND_RED
              : isFilled
                ? "#0f766e"
                : "#0f172a";
          const boxShadow = outOfRange
            ? "inset 0 0 0 2.5px #f59e0b"
            : isActive
              ? `inset 0 0 0 2.5px ${BRAND_RED}`
              : isFilled
                ? "inset 0 0 0 2px #0f766e"
                : "inset 0 0 0 1.5px #cbd5e1";
          const backgroundColor = outOfRange
            ? "#fffbeb"
            : isActive
              ? "#fff5f5"
              : isFilled
                ? "#f0fdfa"
                : "#ffffff";

          return (
            <label
              key={slot.key}
              className="absolute z-[4] block"
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
              }}
              title={slot.label}
            >
              <span className="sr-only">{slot.label}</span>
              <input
                type="number"
                inputMode="decimal"
                enterKeyHint="next"
                step="0.1"
                min={slot.minValue}
                max={slot.maxValue}
                value={raw}
                aria-label={slot.label}
                aria-current={isActive ? "true" : undefined}
                aria-invalid={outOfRange || undefined}
                data-mr-marker-id={slot.markerId}
                data-mr-field-key={slot.key}
                data-mr-marker-state={
                  outOfRange ? "out-of-range" : isActive ? "active" : isFilled ? "filled" : "pending"
                }
                onFocus={() => onMarkerActivate?.(slot.key)}
                onClick={() => onMarkerActivate?.(slot.key)}
                onChange={(event) => {
                  onMarkerActivate?.(slot.key);
                  onValueChange?.(slot.key, event.target.value);
                }}
                onBlur={(event) => {
                  const current = event.currentTarget.value.trim();
                  if (!current) return;
                  const nextKey = nextMrGuideFieldKey(
                    fields,
                    { ...valuesByKey, [slot.key]: current },
                    slot.key,
                    side,
                  );
                  if (nextKey) onMarkerActivate?.(nextKey);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  const current = event.currentTarget.value.trim();
                  if (!current) return;
                  const nextKey = nextMrGuideFieldKey(
                    fields,
                    { ...valuesByKey, [slot.key]: current },
                    slot.key,
                    side,
                  );
                  if (!nextKey) return;
                  onMarkerActivate?.(nextKey);
                  const nextInput = event.currentTarget
                    .closest("[data-mr-guide='true']")
                    ?.querySelector<HTMLInputElement>(`input[data-mr-field-key="${nextKey}"]`);
                  nextInput?.focus();
                }}
                className="h-full min-h-[2rem] w-full rounded-md border-0 text-center font-sans text-[clamp(13px,3.2vw,17px)] font-bold outline-none transition-[box-shadow,background-color,color] duration-150 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                style={{ color, boxShadow, backgroundColor }}
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}

void MR_STATIONS;
