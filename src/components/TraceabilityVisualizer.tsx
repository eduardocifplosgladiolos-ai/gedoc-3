"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Grid3X3,
  ListChecks,
  RotateCcw,
} from "lucide-react";
import { buildTraceabilityModel } from "@/lib/traceability-model";
import type {
  CeAssignment,
  CurriculumModule,
  UnitOfWork,
  ValidationResult,
} from "@/lib/types";

type VisualTab = "sankey" | "matrix" | "tree";

interface Props {
  curriculum: CurriculumModule;
  units: UnitOfWork[];
  assignments: CeAssignment[];
  validation: ValidationResult;
  onJumpToEditor?: () => void;
  onJumpToUnits?: () => void;
}

const CHART_COLORS = [
  "#3b82f6", // blue
  "#10b981", // emerald
  "#8b5cf6", // violet
  "#f59e0b", // amber
  "#06b6d4", // cyan
  "#ec4899", // pink
];

interface SankeyNode {
  kind: "ra" | "ut" | "inst";
  id: string;
  label: string;
  sub: string;
  value: number;
  color: string;
  isWarning?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  outCursor: number;
  inCursor: number;
}

function layoutSankeyColumn(
  items: Omit<SankeyNode, "x" | "y" | "w" | "h" | "outCursor" | "inCursor">[],
  x: number,
  w: number,
  topY: number,
  availH: number,
  gap: number
): SankeyNode[] {
  if (items.length === 0) return [];
  const effectiveValues = items.map((it) => Math.max(it.value, 2));
  const total = effectiveValues.reduce((a, b) => a + b, 0) || 1;
  const usableH = Math.max(items.length * 24, availH - gap * (items.length - 1));
  let y = topY;
  return items.map((it, idx) => {
    const h = Math.max(22, (effectiveValues[idx] / total) * usableH);
    const node: SankeyNode = {
      ...it,
      x,
      y,
      w,
      h,
      outCursor: y,
      inCursor: y,
    };
    y += h + gap;
    return node;
  });
}

function ribbonPath(
  x0: number,
  y0a: number,
  y0b: number,
  x1: number,
  y1a: number,
  y1b: number
): string {
  const mx = (x0 + x1) / 2;
  return `M ${x0} ${y0a} C ${mx} ${y0a}, ${mx} ${y1a}, ${x1} ${y1a} L ${x1} ${y1b} C ${mx} ${y1b}, ${mx} ${y0b}, ${x0} ${y0b} Z`;
}

export function TraceabilityVisualizer({
  curriculum,
  units,
  assignments,
  validation,
  onJumpToEditor,
  onJumpToUnits,
}: Props) {
  const [subTab, setSubTab] = useState<VisualTab>("sankey");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ ra: number; utId: string } | null>(null);

  const model = useMemo(
    () => buildTraceabilityModel(curriculum, units, assignments, validation),
    [curriculum, units, assignments, validation]
  );

  // Sankey geometry
  const sankeyData = useMemo(() => {
    const maxCount = Math.max(
      curriculum.ras.length,
      model.sortedUnits.length,
      model.instruments.length,
      4
    );
    const svgHeight = Math.max(460, maxCount * 46 + 60);
    const availH = svgHeight - 56;

    const raItems = curriculum.ras.map((ra) => {
      const sum = validation.raSummaries.find((s) => s.raNumber === ra.number);
      const w = sum?.totalWeight ?? 0;
      const missingCes = ra.ces.length - (sum?.coveredCes ?? 0);
      return {
        kind: "ra" as const,
        id: `ra-${ra.number}`,
        label: `RA${ra.number}`,
        sub: `${w}% · ${sum?.coveredCes ?? 0}/${ra.ces.length} CEs`,
        value: w,
        color: missingCes > 0 ? "#f59e0b" : CHART_COLORS[0],
        isWarning: missingCes > 0,
      };
    });

    const utItems = model.sortedUnits.map((u) => {
      const bd = model.unitBreakdowns.get(u.id);
      return {
        kind: "ut" as const,
        id: u.id,
        label: u.isDual ? `UT${u.number} DUAL` : `UT${u.number} (${u.evaluation})`,
        sub: `${u.weight}% · ${u.hours}h`,
        value: u.weight,
        color: bd?.isMismatch ? "#ef4444" : u.isDual ? "#8b5cf6" : "#10b981",
        isWarning: bd?.isMismatch,
      };
    });

    const instItems = model.instruments.map((inst, idx) => ({
      kind: "inst" as const,
      id: inst.id,
      label: inst.label.length > 22 ? `${inst.label.slice(0, 21)}…` : inst.label,
      sub: `${inst.weight}% total`,
      value: inst.weight,
      color: inst.isDual ? "#8b5cf6" : CHART_COLORS[(idx + 1) % CHART_COLORS.length],
    }));

    const raNodes = layoutSankeyColumn(raItems, 14, 182, 38, availH, 8);
    const utNodes = layoutSankeyColumn(utItems, 392, 196, 38, availH, 7);
    const instNodes = layoutSankeyColumn(instItems, 774, 192, 38, availH, 14);

    const nodeMap = new Map<string, SankeyNode>();
    [...raNodes, ...utNodes, ...instNodes].forEach((n) => nodeMap.set(n.id, n));

    const links1 = model.links
      .map((l) => {
        const src = nodeMap.get(`ra-${l.raNumber}`);
        const dst = nodeMap.get(l.unitId);
        if (!src || !dst || l.weight <= 0) return null;
        const srcSpan = (l.weight / Math.max(src.value, 0.1)) * src.h;
        const dstSpan = (l.weight / Math.max(dst.value, 0.1)) * dst.h;
        const path = ribbonPath(
          src.x + src.w,
          src.outCursor,
          src.outCursor + srcSpan,
          dst.x,
          dst.inCursor,
          dst.inCursor + dstSpan
        );
        src.outCursor += srcSpan;
        dst.inCursor += dstSpan;
        return {
          type: "ra-ut" as const,
          srcId: src.id,
          dstId: dst.id,
          color: dst.color,
          path,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const links2: {
      type: "ut-inst";
      srcId: string;
      dstId: string;
      color: string;
      path: string;
    }[] = [];

    for (const u of model.sortedUnits) {
      const src = nodeMap.get(u.id);
      const bd = model.unitBreakdowns.get(u.id);
      if (!src || !bd) continue;
      const denom = Math.max(src.value, bd.totalAeWeight, 0.1);
      for (const item of bd.items) {
        const dst = nodeMap.get(item.instrumentId);
        if (!dst || item.weight <= 0) continue;
        const srcSpan = (item.weight / denom) * src.h;
        const dstSpan = (item.weight / Math.max(dst.value, 0.1)) * dst.h;
        const path = ribbonPath(
          src.x + src.w,
          src.outCursor,
          src.outCursor + srcSpan,
          dst.x,
          dst.inCursor,
          dst.inCursor + dstSpan
        );
        src.outCursor += srcSpan;
        dst.inCursor += dstSpan;
        links2.push({
          type: "ut-inst",
          srcId: src.id,
          dstId: dst.id,
          color: dst.color,
          path,
        });
      }
    }

    return { svgHeight, raNodes, utNodes, instNodes, links1, links2 };
  }, [curriculum.ras, model, validation.raSummaries]);

  function isSankeyNodeHighlighted(nodeId: string): boolean {
    if (!selectedNodeId) return true;
    if (selectedNodeId === nodeId) return true;
    if (selectedNodeId.startsWith("ra-")) {
      const myUts = new Set(
        sankeyData.links1.filter((l) => l.srcId === selectedNodeId).map((l) => l.dstId)
      );
      if (myUts.has(nodeId)) return true;
      return sankeyData.links2.some((l) => myUts.has(l.srcId) && l.dstId === nodeId);
    }
    if (selectedNodeId.startsWith("inst-")) {
      const myUts = new Set(
        sankeyData.links2.filter((l) => l.dstId === selectedNodeId).map((l) => l.srcId)
      );
      if (myUts.has(nodeId)) return true;
      return sankeyData.links1.some((l) => myUts.has(l.dstId) && l.srcId === nodeId);
    }
    return (
      sankeyData.links1.some((l) => l.dstId === selectedNodeId && l.srcId === nodeId) ||
      sankeyData.links2.some((l) => l.srcId === selectedNodeId && l.dstId === nodeId)
    );
  }

  function isSankeyLinkHighlighted(link: {
    type: "ra-ut" | "ut-inst";
    srcId: string;
    dstId: string;
  }): boolean {
    if (!selectedNodeId) return true;
    if (selectedNodeId.startsWith("ra-")) {
      if (link.type === "ra-ut") return link.srcId === selectedNodeId;
      const myUts = new Set(
        sankeyData.links1.filter((l) => l.srcId === selectedNodeId).map((l) => l.dstId)
      );
      return myUts.has(link.srcId);
    }
    if (selectedNodeId.startsWith("inst-")) {
      if (link.type === "ut-inst") return link.dstId === selectedNodeId;
      const myUts = new Set(
        sankeyData.links2.filter((l) => l.dstId === selectedNodeId).map((l) => l.srcId)
      );
      return myUts.has(link.dstId);
    }
    return link.srcId === selectedNodeId || link.dstId === selectedNodeId;
  }

  const sankeyInspectorText = useMemo(() => {
    if (!selectedNodeId) return null;
    if (selectedNodeId.startsWith("ra-")) {
      const raNum = Number(selectedNodeId.slice(3));
      const ra = curriculum.ras.find((r) => r.number === raNum);
      const sum = validation.raSummaries.find((s) => s.raNumber === raNum);
      const rel = model.links.filter((l) => l.raNumber === raNum);
      const parts = rel.map((l) => {
        const u = units.find((x) => x.id === l.unitId);
        return `UT${u?.number}${u?.isDual ? " DUAL" : ""} (${l.weight}% · CEs: ${l.ces.join(", ")})`;
      });
      return {
        title: `RA${raNum} · ${ra?.title || ""} (${sum?.totalWeight ?? 0}%)`,
        detail: parts.length > 0 ? parts.join(" · ") : "Sin criterios asignados todavía.",
      };
    }
    if (selectedNodeId.startsWith("inst-")) {
      const inst = model.instruments.find((i) => i.id === selectedNodeId);
      return {
        title: `Instrumento: ${inst?.label || ""}`,
        detail: `Peso acumulado en el módulo: ${inst?.weight ?? 0}%${inst?.isDual ? " (FEOE / empresa)" : ""}.`,
      };
    }
    const u = units.find((x) => x.id === selectedNodeId);
    if (!u) return null;
    const rel = model.links.filter((l) => l.unitId === u.id);
    const bd = model.unitBreakdowns.get(u.id);
    const cesStr = rel.map((l) => `RA${l.raNumber} (${l.ces.join(",")})`).join(" · ") || "Sin CEs asignados";
    const instStr =
      bd?.items.map((it) => `${it.label} ${it.weight}%`).join(" · ") || "Sin pruebas definidas";
    return {
      title: `UT ${u.number}: ${u.title} (${u.evaluation} · ${u.hours}h · ${u.weight}%)`,
      detail: `${cesStr} — Evaluación: ${instStr}`,
    };
  }, [selectedNodeId, curriculum.ras, validation.raSummaries, model, units]);

  const activeMatrixDetail = useMemo(() => {
    if (!selectedCell) return null;
    const link = model.links.find(
      (l) => l.raNumber === selectedCell.ra && l.unitId === selectedCell.utId
    );
    const ra = curriculum.ras.find((r) => r.number === selectedCell.ra);
    const u = units.find((x) => x.id === selectedCell.utId);
    if (!link || !ra || !u) return null;
    const ceTexts = link.ces.map((letter) => {
      const found = ra.ces.find((c) => c.letter.toLowerCase() === letter.toLowerCase());
      return `${letter}) ${found?.text || ""}`;
    });
    const bd = model.unitBreakdowns.get(u.id);
    return { link, ra, u, ceTexts, bd };
  }, [selectedCell, model, curriculum.ras, units]);

  return (
    <div className="space-y-4">
      {/* Sub-navigation for the 3 visual perspectives */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Vistas gráficas de trazabilidad">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "sankey"}
            onClick={() => setSubTab("sankey")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === "sankey"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Flujo Sankey
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "matrix"}
            onClick={() => setSubTab("matrix")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === "matrix"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            Matriz RA × UT
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "tree"}
            onClick={() => setSubTab("tree")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === "tree"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Árbol Semáforo
          </button>
        </div>

        <span className="text-xs text-zinc-500">
          {validation.coveredCes}/{validation.totalCes} CEs · {validation.totalWeight}% total
        </span>
      </div>

      {/* VIEW 1: SANKEY */}
      {subTab === "sankey" && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Flujo de trazabilidad: RA → UT → Instrumentos
              </h2>
              <p className="text-xs text-zinc-600">
                Pincha cualquier bloque para aislar su recorrido completo (en ámbar/rojo si hay algún aviso).
              </p>
            </div>
            {selectedNodeId && (
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <RotateCcw className="h-3 w-3" />
                Ver todo
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 980 ${sankeyData.svgHeight}`}
              className="h-auto w-full min-w-[760px] select-none"
            >
              <text x="14" y="20" fontSize="11" fontWeight="700" fill="currentColor" opacity="0.6">
                1. RESULTADOS DE APRENDIZAJE
              </text>
              <text x="392" y="20" fontSize="11" fontWeight="700" fill="currentColor" opacity="0.6">
                2. UNIDADES DE TRABAJO
              </text>
              <text x="774" y="20" fontSize="11" fontWeight="700" fill="currentColor" opacity="0.6">
                3. INSTRUMENTOS
              </text>

              {[...sankeyData.links1, ...sankeyData.links2].map((l, idx) => {
                const rel = isSankeyLinkHighlighted(l);
                const opacity = selectedNodeId ? (rel ? 0.65 : 0.06) : 0.28;
                return (
                  <path
                    key={`${l.srcId}-${l.dstId}-${idx}`}
                    d={l.path}
                    fill={l.color}
                    fillOpacity={opacity}
                    className="transition-opacity duration-150"
                  />
                );
              })}

              {[...sankeyData.raNodes, ...sankeyData.utNodes, ...sankeyData.instNodes].map((n) => {
                const rel = isSankeyNodeHighlighted(n.id);
                const isSel = selectedNodeId === n.id;
                const showSub = n.h >= 28;
                return (
                  <g
                    key={n.id}
                    style={{ cursor: "pointer", opacity: selectedNodeId ? (rel ? 1 : 0.25) : 1 }}
                    onClick={() => setSelectedNodeId((prev) => (prev === n.id ? null : n.id))}
                  >
                    <rect
                      x={n.x}
                      y={n.y}
                      width={n.w}
                      height={n.h}
                      rx="6"
                      fill="currentColor"
                      fillOpacity="0.06"
                      stroke={isSel ? "#3b82f6" : n.isWarning ? n.color : "currentColor"}
                      strokeOpacity={isSel || n.isWarning ? 0.9 : 0.22}
                      strokeWidth={isSel ? 2 : 1}
                    />
                    <rect x={n.x} y={n.y} width="5" height={n.h} rx="2" fill={n.color} />
                    <text
                      x={n.x + 12}
                      y={n.y + (showSub ? n.h / 2 - 2 : n.h / 2 + 4)}
                      fontSize="11"
                      fontWeight="700"
                      fill="currentColor"
                    >
                      {n.label}
                    </text>
                    {showSub && (
                      <text
                        x={n.x + 12}
                        y={n.y + n.h / 2 + 11}
                        fontSize="10"
                        fill="currentColor"
                        opacity="0.65"
                      >
                        {n.sub}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700">
            {sankeyInspectorText ? (
              <>
                <strong className="text-zinc-900">{sankeyInspectorText.title}:</strong>{" "}
                {sankeyInspectorText.detail}
              </>
            ) : (
              <>
                <strong className="text-zinc-900">Inspector:</strong> haz clic sobre cualquier RA, UT o instrumento del diagrama para ver sus CEs, horas y pruebas exactas.
              </>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: MATRIX */}
      {subTab === "matrix" && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-900">Centro vs. DUAL</span>
                <span className="tabular-nums text-zinc-600">
                  {validation.centerWeight}% / {validation.dualWeight}%
                </span>
              </div>
              <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                <div style={{ width: `${Math.min(100, validation.centerWeight)}%`, backgroundColor: "#3b82f6" }} />
                <div style={{ width: `${Math.min(100, validation.dualWeight)}%`, backgroundColor: "#8b5cf6" }} />
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500">
                {validation.totalCenterHours}h centro + {validation.totalDualHours}h DUAL
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-900">Reparto por Evaluación</span>
                <span className="tabular-nums text-zinc-600">
                  {model.evalSummaries.map((e) => `${e.weight}%`).join(" · ")}
                </span>
              </div>
              <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                {model.evalSummaries.map((e, i) => (
                  <div
                    key={e.evaluation}
                    title={`${e.evaluation}: ${e.weight}%`}
                    style={{
                      width: `${Math.min(100, e.weight)}%`,
                      backgroundColor: CHART_COLORS[i],
                    }}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500">
                {model.evalSummaries.map((e) => `${e.evaluation} (${e.units.length} UT)`).join(" · ")}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-900">Instrumentos de calificación</span>
                <span className="tabular-nums text-zinc-600">
                  {model.instruments.reduce((a, b) => a + b.weight, 0)}%
                </span>
              </div>
              <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                {model.instruments.map((inst, i) => (
                  <div
                    key={inst.id}
                    title={`${inst.label}: ${inst.weight}%`}
                    style={{
                      width: `${Math.min(100, inst.weight)}%`,
                      backgroundColor: inst.isDual ? "#8b5cf6" : CHART_COLORS[i % CHART_COLORS.length],
                    }}
                  />
                ))}
              </div>
              <p className="mt-1.5 truncate text-[11px] text-zinc-500">
                {model.instruments.map((i) => `${i.label} ${i.weight}%`).join(" · ") || "Sin pruebas"}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  Matriz de calor interactiva (RA × UT)
                </h2>
                <p className="text-xs text-zinc-600">
                  Haz clic en cualquier cruce coloreado para inspeccionar sus CEs exactos y sus pruebas de evaluación.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-700">
                    <th className="px-2.5 py-2 text-left font-semibold">RA</th>
                    {model.sortedUnits.map((u) => (
                      <th key={u.id} className="px-2 py-2 font-semibold">
                        <div className={u.isDual ? "text-blue-700" : ""}>
                          {u.isDual ? `UT${u.number} DUAL` : `UT${u.number}`}
                        </div>
                        <div className="text-[10px] font-normal text-zinc-500">
                          {u.evaluation} · {u.weight}%
                        </div>
                      </th>
                    ))}
                    <th className="px-2.5 py-2 font-semibold">TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  {curriculum.ras.map((ra) => {
                    const sum = validation.raSummaries.find((s) => s.raNumber === ra.number);
                    return (
                      <tr key={ra.number} className="border-b border-zinc-100">
                        <td className="whitespace-nowrap px-2.5 py-2 text-left font-semibold text-zinc-900">
                          RA{ra.number}{" "}
                          <span className="font-normal text-zinc-500">
                            ({sum?.coveredCes ?? 0}/{ra.ces.length})
                          </span>
                        </td>
                        {model.sortedUnits.map((u) => {
                          const link = model.links.find(
                            (l) => l.raNumber === ra.number && l.unitId === u.id
                          );
                          if (!link) {
                            return (
                              <td key={u.id} className="px-1.5 py-2 text-zinc-400 opacity-40">
                                ·
                              </td>
                            );
                          }
                          const isSel =
                            selectedCell?.ra === ra.number && selectedCell?.utId === u.id;
                          const alpha = Math.min(0.45, 0.14 + link.weight / 55);
                          const bg = u.isDual
                            ? `rgba(139, 92, 246, ${alpha})`
                            : `rgba(59, 130, 246, ${alpha})`;
                          return (
                            <td key={u.id} className="p-1">
                              <button
                                type="button"
                                onClick={() => setSelectedCell({ ra: ra.number, utId: u.id })}
                                style={{ backgroundColor: bg }}
                                className={`w-full rounded-md border px-1.5 py-1.5 transition ${
                                  isSel
                                    ? "border-blue-600 ring-1 ring-blue-500"
                                    : "border-zinc-200 hover:border-blue-400"
                                }`}
                              >
                                <div className="font-semibold tabular-nums text-zinc-900">
                                  {link.weight}%
                                </div>
                                <div className="text-[10px] text-zinc-600">
                                  {link.ces.length} CE
                                </div>
                              </button>
                            </td>
                          );
                        })}
                        <td
                          className={`px-2.5 py-2 font-semibold tabular-nums ${
                            (sum?.totalWeight ?? 0) === 0 ? "text-amber-700" : "text-zinc-900"
                          }`}
                        >
                          {sum?.totalWeight ?? 0}%
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-zinc-50 font-semibold text-zinc-900">
                    <td className="px-2.5 py-2 text-left">TOTAL</td>
                    {model.sortedUnits.map((u) => (
                      <td key={u.id} className="px-2 py-2 tabular-nums">
                        {u.weight}%
                      </td>
                    ))}
                    <td
                      className={`px-2.5 py-2 tabular-nums ${
                        validation.totalWeight === 100 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {validation.totalWeight}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700">
              {activeMatrixDetail ? (
                <div className="space-y-1.5">
                  <p>
                    <strong className="text-zinc-900">
                      RA{activeMatrixDetail.ra.number} × UT {activeMatrixDetail.u.number} ({activeMatrixDetail.u.title}):
                    </strong>{" "}
                    aporta <strong>{activeMatrixDetail.link.weight}%</strong> a la nota final (
                    {activeMatrixDetail.bd?.items.map((it) => `${it.label} ${it.weight}%`).join(" · ") || "sin pruebas"}
                    ).
                  </p>
                  <ul className="space-y-0.5 text-[11px] text-zinc-600">
                    {activeMatrixDetail.ceTexts.map((txt) => (
                      <li key={txt}>{txt}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <strong className="text-zinc-900">Detalle de cruce:</strong> haz clic en cualquier casilla de la tabla para ver los CEs concretos que evalúa.
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: AUDIT TREE */}
      {subTab === "tree" && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Árbol «Semáforo de auditoría» por Evaluación
              </h2>
              <p className="text-xs text-zinc-600">
                Comprueba en segundos que cada evaluación, UT, prueba y CE cierra al 100% sin huecos ni duplicados.
              </p>
            </div>
          </div>

          {/* Live status banner */}
          {validation.isValid ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Trazabilidad cerrada al 100%: {validation.coveredCes}/{validation.totalCes} CEs asignados · 0 duplicados · Todas las UTs y pruebas suman 100%.
              </span>
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{validation.errors.length} alerta(s) de trazabilidad detectadas</span>
              </div>
              <ul className="list-disc space-y-0.5 pl-5 text-[11px]">
                {validation.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2 pt-1">
                {onJumpToEditor && (validation.orphanCes.length > 0 || validation.duplicateCes.length > 0) && (
                  <button
                    type="button"
                    onClick={onJumpToEditor}
                    className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                  >
                    Corregir CEs en asignación →
                  </button>
                )}
                {onJumpToUnits && (validation.unitMismatches.length > 0 || validation.totalWeight !== 100) && (
                  <button
                    type="button"
                    onClick={onJumpToUnits}
                    className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    Ajustar UTs y pruebas →
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Evaluation branches */}
          <div className="space-y-2.5">
            {model.evalSummaries.map((ev) => {
              const evHasMismatch = ev.units.some(
                (u) => model.unitBreakdowns.get(u.id)?.isMismatch
              );
              return (
                <details
                  key={ev.evaluation}
                  open
                  className="rounded-xl border border-zinc-200 bg-zinc-50 p-3"
                >
                  <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-zinc-900">
                    <span>
                      {ev.evaluation} Evaluación ({ev.units.length} UTs · {ev.hours}h · {ev.weight}%)
                    </span>
                    <span
                      className={
                        evHasMismatch ? "text-red-700" : "text-emerald-700"
                      }
                    >
                      {evHasMismatch ? "Con descuadre en pruebas" : "Cuadrada"}
                    </span>
                  </summary>

                  <div className="mt-2.5 space-y-2">
                    {ev.units.length === 0 ? (
                      <p className="text-xs text-zinc-500">Sin unidades asignadas a esta evaluación.</p>
                    ) : (
                      ev.units.map((u) => {
                        const bd = model.unitBreakdowns.get(u.id);
                        const uLinks = model.links.filter((l) => l.unitId === u.id);
                        const hasNoCes = uLinks.length === 0;
                        const isError = Boolean(bd?.isMismatch);
                        const isWarn = !isError && hasNoCes;

                        return (
                          <div
                            key={u.id}
                            className={`rounded-lg border bg-white p-3 space-y-2 ${
                              isError
                                ? "border-red-200"
                                : isWarn
                                  ? "border-amber-200"
                                  : "border-zinc-200"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-2.5 w-2.5 rounded-full ${
                                    isError
                                      ? "bg-red-500"
                                      : isWarn
                                        ? "bg-amber-500"
                                        : "bg-emerald-500"
                                  }`}
                                />
                                <strong className="text-zinc-900">
                                  UT {u.number}
                                  {u.isDual ? " · DUAL" : ""}: {u.title}
                                </strong>
                                <span className="text-zinc-500">
                                  · {u.hours}h · {u.weight}%
                                </span>
                              </div>
                              <span
                                className={`text-[11px] font-medium ${
                                  isError ? "text-red-700" : "text-zinc-600"
                                }`}
                              >
                                {bd?.items.map((it) => `${it.label} ${it.weight}%`).join(" + ") || "Sin pruebas"}
                                {isError ? ` = ${bd?.totalAeWeight}% ≠ ${u.weight}%` : ""}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {uLinks.length === 0 ? (
                                <span className="text-[11px] text-amber-800">
                                  Sin CEs vinculados a esta UT.
                                </span>
                              ) : (
                                uLinks.map((l) => (
                                  <span
                                    key={l.raNumber}
                                    className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-700"
                                  >
                                    <strong className="text-zinc-900">RA{l.raNumber}:</strong>{" "}
                                    {l.ces.join(", ")} ({l.weight}%)
                                  </span>
                                ))
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
