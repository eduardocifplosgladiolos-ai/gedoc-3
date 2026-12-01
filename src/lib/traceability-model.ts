import type {
  CeAssignment,
  CurriculumModule,
  UnitOfWork,
  ValidationResult,
} from "./types";

export interface TraceabilityLink {
  raNumber: number;
  unitId: string;
  ces: string[];
  weight: number;
}

export interface InstrumentSlice {
  id: string;
  label: string;
  weight: number;
  isDual: boolean;
}

export interface UnitInstrumentBreakdown {
  unitId: string;
  totalAeWeight: number;
  isMismatch: boolean;
  items: { instrumentId: string; label: string; weight: number }[];
}

export interface EvalSummary {
  evaluation: "1ª" | "2ª" | "3ª";
  weight: number;
  hours: number;
  units: UnitOfWork[];
}

export interface TraceabilityModel {
  links: TraceabilityLink[];
  instruments: InstrumentSlice[];
  unitBreakdowns: Map<string, UnitInstrumentBreakdown>;
  evalSummaries: EvalSummary[];
  sortedUnits: UnitOfWork[];
}

const EVALS: ("1ª" | "2ª" | "3ª")[] = ["1ª", "2ª", "3ª"];

function getUnitInstruments(u: UnitOfWork): { label: string; weight: number; isDual: boolean }[] {
  if (u.isDual) {
    return u.weight > 0
      ? [{ label: "Diario de seguimiento FEOE/DUAL", weight: u.weight, isDual: true }]
      : [];
  }
  if (u.evaluationItems && u.evaluationItems.length > 0) {
    return u.evaluationItems
      .filter((it) => it.weight > 0)
      .map((it) => ({ label: it.label, weight: it.weight, isDual: false }));
  }
  const items: { label: string; weight: number; isDual: boolean }[] = [];
  if (u.examWeight > 0) items.push({ label: "Pruebas objetivas", weight: u.examWeight, isDual: false });
  if (u.activitiesWeight > 0) items.push({ label: "Actividades en el aula", weight: u.activitiesWeight, isDual: false });
  if (u.notebookWeight > 0) items.push({ label: "Cuaderno de prácticas", weight: u.notebookWeight, isDual: false });
  return items;
}

/**
 * Builds the unified traceability graph (RA -> UT -> Instrument & Evaluation)
 * from the active draft so Sankey, Heatmap Matrix, and Audit Tree stay in sync.
 */
export function buildTraceabilityModel(
  curriculum: CurriculumModule,
  units: UnitOfWork[],
  assignments: CeAssignment[],
  validation: ValidationResult
): TraceabilityModel {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const sortedUnits = [...units].sort(
    (a, b) => (a.isDual ? 1 : 0) - (b.isDual ? 1 : 0) || a.number - b.number
  );

  // Group CEs per (unitId, raNumber)
  const unitCeTotals = new Map<string, number>();
  const groupedCes = new Map<string, string[]>();

  for (const a of assignments) {
    if (!unitMap.has(a.unitId)) continue;
    unitCeTotals.set(a.unitId, (unitCeTotals.get(a.unitId) || 0) + 1);
    const key = `${a.raNumber}:${a.unitId}`;
    if (!groupedCes.has(key)) groupedCes.set(key, []);
    const list = groupedCes.get(key)!;
    if (!list.includes(a.ceLetter)) list.push(a.ceLetter);
  }

  const links: TraceabilityLink[] = [];
  for (const ra of curriculum.ras) {
    for (const u of sortedUnits) {
      const key = `${ra.number}:${u.id}`;
      const ces = groupedCes.get(key);
      if (!ces || ces.length === 0) continue;
      const totalInUnit = unitCeTotals.get(u.id) || 1;
      const weight = Math.round(((u.weight * ces.length) / totalInUnit) * 10) / 10;
      links.push({
        raNumber: ra.number,
        unitId: u.id,
        ces: [...ces].sort(),
        weight,
      });
    }
  }

  // Aggregate unique instruments across all units
  const instMap = new Map<string, InstrumentSlice>();
  const unitBreakdowns = new Map<string, UnitInstrumentBreakdown>();

  for (const u of units) {
    const rawItems = getUnitInstruments(u);
    const totalAeWeight = rawItems.reduce((acc, it) => acc + it.weight, 0);
    const isMismatch = !u.isDual && totalAeWeight !== u.weight;

    const mappedItems = rawItems.map((it) => {
      const normKey = it.label.trim().toLowerCase();
      let slice = instMap.get(normKey);
      if (!slice) {
        slice = {
          id: `inst-${instMap.size + 1}`,
          label: it.label.trim(),
          weight: 0,
          isDual: it.isDual,
        };
        instMap.set(normKey, slice);
      }
      slice.weight = Math.round((slice.weight + it.weight) * 10) / 10;
      return { instrumentId: slice.id, label: slice.label, weight: it.weight };
    });

    unitBreakdowns.set(u.id, {
      unitId: u.id,
      totalAeWeight,
      isMismatch,
      items: mappedItems,
    });
  }

  const instruments = Array.from(instMap.values()).sort((a, b) => b.weight - a.weight);

  const evalSummaries: EvalSummary[] = EVALS.map((ev) => {
    const evUnits = sortedUnits.filter((u) => u.evaluation === ev);
    return {
      evaluation: ev,
      weight: evUnits.reduce((acc, u) => acc + u.weight, 0),
      hours: evUnits.reduce((acc, u) => acc + u.hours, 0),
      units: evUnits,
    };
  });

  // Reference validation so orphan/mismatch state remains consistent if callers pass it
  void validation;

  return {
    links,
    instruments,
    unitBreakdowns,
    evalSummaries,
    sortedUnits,
  };
}
