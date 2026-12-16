export type HelpGuideSketchRow = {
  label: string;
  tone: "brand" | "clinical" | "muted" | "mint";
};

export type HelpGuideSection = {
  id: string;
  title: string;
  route: string;
  routeLabel: string;
  summary: string;
  steps: string[];
  sketch: HelpGuideSketchRow[];
};

export const HELP_GUIDE_SECTIONS: readonly HelpGuideSection[] = [
  {
    id: "dashboard",
    title: "Panel de gestión",
    route: "/",
    routeLabel: "Dashboard",
    summary:
      "El tablero resume el día clínico: pacientes, borradores abiertos, operaciones activas y saldos. Empezá acá cuando necesitás priorizar qué sigue.",
    steps: [
      "Revisá los indicadores del día (creados hoy, mediciones abiertas, saldos).",
      "Usá Acciones rápidas para buscar un paciente o saltar a la cola operativa.",
      "Abrí un ítem del trabajo pendiente para continuar sin perder el contexto.",
    ],
    sketch: [
      { label: "KPIs del día", tone: "clinical" },
      { label: "Trabajo de hoy", tone: "brand" },
      { label: "Acciones rápidas", tone: "mint" },
      { label: "Actividad reciente", tone: "muted" },
    ],
  },
  {
    id: "patients",
    title: "Pacientes",
    route: "/patients",
    routeLabel: "Pacientes",
    summary:
      "Alta, búsqueda y ficha clínica. Toda medición u operación nace desde un paciente: si no lo encontrás, crealo antes de medir.",
    steps: [
      "Buscá por nombre o documento desde el listado o la barra superior.",
      "Abrí la ficha para ver mediciones, operaciones y datos demográficos.",
      "Editá datos clínicos sin salir del flujo; el historial queda en la misma ficha.",
    ],
    sketch: [
      { label: "Buscador clínico", tone: "clinical" },
      { label: "Listado de pacientes", tone: "muted" },
      { label: "Ficha + historial", tone: "brand" },
    ],
  },
  {
    id: "measurements",
    title: "Mediciones",
    route: "/patients",
    routeLabel: "Mediciones",
    summary:
      "La toma de medidas sigue el modelo de cada prenda del catálogo: al elegir la prenda, el sistema muestra la figura y los campos correctos. No hace falta memorizar el formulario: la guía indica qué medir.",
    steps: [
      "Desde la ficha del paciente, iniciá una medición nueva o continuá un borrador.",
      "Elegí la prenda del catálogo: eso fija el modelo (campos + figura) que vas a completar.",
      "Completá campo por campo con la figura de apoyo; los rangos evitan errores de tipeo (p. ej. cefálico ≤65 cm, cuello ≤70 cm).",
      "Podés guardar borrador y seguir después, o finalizar cuando esté completo.",
    ],
    sketch: [
      { label: "Contexto del paciente", tone: "muted" },
      { label: "Guía corporal", tone: "clinical" },
      { label: "Campos de medida", tone: "brand" },
      { label: "Guardar / finalizar", tone: "mint" },
    ],
  },
  {
    id: "operations",
    title: "Operaciones",
    route: "/operations",
    routeLabel: "Operaciones",
    summary:
      "La cola operativa concentra presupuestos, producción y entregas. Seguís saldos y estados sin salir del módulo.",
    steps: [
      "Entrá a la cola para ver pendientes de cobro, producción o entrega.",
      "Abrí una operación desde el paciente cuando necesités presupuestar.",
      "Actualizá el estado a medida que avanza el pedido; el saldo queda visible.",
    ],
    sketch: [
      { label: "Filtros de cola", tone: "muted" },
      { label: "Pendientes de cobro", tone: "brand" },
      { label: "Producción / entrega", tone: "clinical" },
    ],
  },
  {
    id: "finance",
    title: "Caja y finanzas",
    route: "/finance",
    routeLabel: "Caja",
    summary:
      "Caja diaria igual que la hoja Caja del Excel: abonos, reclamados, bancos, egresos y cuadre de efectivo.",
    steps: [
      "Los pagos entran desde el paciente: en su operación tocá \"+ Abono\" (monto, cómo pagó y tipo: 1 Vez, R, MEFE o Reclamado).",
      "Lo que sale de la caja se registra en Caja con \"+ Egreso\".",
      "Al cerrar, tocá \"Cerrar el día\": revisá pagos y egresos, contá el efectivo y guardá. La caja dice si cuadra, falta o sobra.",
      "La caja calcula sola: Abonos + Reclamados − Bancos = Venta bruta; − Egresos = Venta neta; Real − Venta neta = Diferencia.",
    ],
    sketch: [
      { label: "Resumen diario", tone: "mint" },
      { label: "Movimientos", tone: "muted" },
      { label: "Conciliación", tone: "brand" },
    ],
  },
] as const;

export function getHelpGuideToc(): ReadonlyArray<{ id: string; title: string; href: string }> {
  return HELP_GUIDE_SECTIONS.map((section) => ({
    id: section.id,
    title: section.title,
    href: `#${section.id}`,
  }));
}
