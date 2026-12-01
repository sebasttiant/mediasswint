import { BODY_CIRCUMFERENCE_CM, SEGMENT_LENGTH_CM } from "./measurement-ranges";

/**
 * Media a la rodilla (MR) — stations match the printed form:
 * 7 circumferences + 6 intermediate distances per leg (× right/left).
 * The annotated "15 vs 13" product question stays open; this ships the
 * 13 visible on the paper diagram (C1–C7 + D1–D6).
 */
export const MR_TEMPLATE_CODE = "mr-v1";
export const MR_TEMPLATE_NAME = "Media a la rodilla v1";
export const MR_TEMPLATE_VERSION = 1;
export const MR_TEMPLATE_DESCRIPTION =
  "Plantilla bilateral para media a la rodilla: 7 circunferencias y 6 distancias por pierna";

const MR_SIDE = {
  RIGHT: "right",
  LEFT: "left",
} as const;

const MR_FIELD_KIND = {
  CIRCUMFERENCE: "circumference",
  DISTANCE: "distance",
} as const;

type MrSide = (typeof MR_SIDE)[keyof typeof MR_SIDE];
type MrFieldKind = (typeof MR_FIELD_KIND)[keyof typeof MR_FIELD_KIND];

export type MrTemplateFieldMetadata = {
  layout: "mr";
  kind: MrFieldKind;
  side: MrSide;
  anatomyZone: string;
  markerId: string;
  stationId?: string;
  fromStationId?: string;
  toStationId?: string;
};

export type MrTemplateField = {
  key: string;
  label: string;
  fieldType: "NUMBER";
  unit: "cm";
  isRequired: true;
  sortOrder: number;
  minValue: number;
  maxValue: number;
  metadata: MrTemplateFieldMetadata;
};

export type MrTemplateSection = {
  title: string;
  sortOrder: number;
  fields: ReadonlyArray<MrTemplateField>;
};

export type MrTemplate = {
  code: typeof MR_TEMPLATE_CODE;
  name: typeof MR_TEMPLATE_NAME;
  version: typeof MR_TEMPLATE_VERSION;
  description: typeof MR_TEMPLATE_DESCRIPTION;
  sections: ReadonlyArray<MrTemplateSection>;
};

export const MR_STATIONS = [
  { id: "belowKnee", label: "Debajo de la rodilla" },
  { id: "calfMax", label: "Parte más gruesa de la pantorrilla" },
  { id: "calfStart", label: "Inicio de pantorrilla" },
  { id: "aboveAnkle", label: "Parte más delgada encima del tobillo" },
  { id: "heelAnkle", label: "Talón y tobillos" },
  { id: "empeine", label: "Empeine" },
  { id: "toeRoot", label: "Nacimiento de los dedos" },
] as const;

export type MrStationId = (typeof MR_STATIONS)[number]["id"];

export const MR_ENDPOINT_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  MR_STATIONS.map((station) => [station.id, station.label]),
);

const SIDE_DEFINITIONS = [
  { side: MR_SIDE.RIGHT, name: "Right", label: "derecha" },
  { side: MR_SIDE.LEFT, name: "Left", label: "izquierda" },
] as const;

function capitalize(value: string): string {
  return `${value[0]!.toUpperCase()}${value.slice(1)}`;
}

function metadata(
  kind: MrFieldKind,
  side: MrSide,
  markerId: string,
  anatomyZone: string,
  endpoints: Pick<MrTemplateFieldMetadata, "stationId" | "fromStationId" | "toStationId"> = {},
): MrTemplateFieldMetadata {
  return {
    layout: "mr",
    kind,
    side,
    markerId,
    anatomyZone,
    ...endpoints,
  };
}

function buildLegFields(side: (typeof SIDE_DEFINITIONS)[number]): ReadonlyArray<MrTemplateField> {
  const circumferences = MR_STATIONS.map((station, index) => ({
    key: `mr${side.name}${capitalize(station.id)}Circumference`,
    label: `Contorno ${station.label} ${side.label}`,
    fieldType: "NUMBER" as const,
    unit: "cm" as const,
    isRequired: true as const,
    sortOrder: index,
    minValue: BODY_CIRCUMFERENCE_CM.min,
    maxValue: BODY_CIRCUMFERENCE_CM.max,
    metadata: metadata(
      MR_FIELD_KIND.CIRCUMFERENCE,
      side.side,
      `${side.side}-${station.id}-circumference`,
      `mr.${side.side}.${station.id}`,
      { stationId: station.id },
    ),
  }));

  const distances = MR_STATIONS.slice(0, -1).map((fromStation, index) => {
    const toStation = MR_STATIONS[index + 1]!;
    return {
      key: `mr${side.name}${capitalize(fromStation.id)}To${capitalize(toStation.id)}Distance`,
      label: `Distancia ${fromStation.label} a ${toStation.label} ${side.label}`,
      fieldType: "NUMBER" as const,
      unit: "cm" as const,
      isRequired: true as const,
      sortOrder: MR_STATIONS.length + index,
      minValue: SEGMENT_LENGTH_CM.min,
      maxValue: SEGMENT_LENGTH_CM.max,
      metadata: metadata(
        MR_FIELD_KIND.DISTANCE,
        side.side,
        `${side.side}-${fromStation.id}-to-${toStation.id}-distance`,
        `mr.${side.side}.${fromStation.id}-to-${toStation.id}`,
        { fromStationId: fromStation.id, toStationId: toStation.id },
      ),
    };
  });

  return [...circumferences, ...distances];
}

export function buildMrTemplate(): MrTemplate {
  return {
    code: MR_TEMPLATE_CODE,
    name: MR_TEMPLATE_NAME,
    version: MR_TEMPLATE_VERSION,
    description: MR_TEMPLATE_DESCRIPTION,
    sections: SIDE_DEFINITIONS.map((side, index) => ({
      title: `Pierna ${side.label}`,
      sortOrder: index,
      fields: buildLegFields(side),
    })),
  };
}

/** 13 fields per leg × 2 = 26 */
export const MR_FIELD_COUNT = buildMrTemplate().sections.reduce(
  (total, section) => total + section.fields.length,
  0,
);
