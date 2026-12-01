"use client";

import { useState } from "react";
import { LayoutList, Network } from "lucide-react";
import type { CeAssignment, CurriculumModule, UnitOfWork, ValidationResult } from "@/lib/types";
import { TraceabilityVisualizer } from "./TraceabilityVisualizer";

interface Props {
  curriculum: CurriculumModule;
  units: UnitOfWork[];
  assignments: CeAssignment[];
  validation: ValidationResult;
  onChangeAssignments: (assignments: CeAssignment[]) => void;
  onGoToUnits?: () => void;
  onBack: () => void;
  onNext: () => void;
}

export function Step3Traceability({
  curriculum,
  units,
  assignments,
  validation,
  onChangeAssignments,
  onGoToUnits,
  onBack,
  onNext,
}: Props) {
  const [mode, setMode] = useState<"assign" | "visual">("assign");

  function assignCe(raNumber: number, ceLetter: string, unitId: string) {
    const rest = assignments.filter(
      (a) => !(a.raNumber === raNumber && a.ceLetter === ceLetter)
    );
    if (!unitId) {
      onChangeAssignments(rest);
      return;
    }
    const unit = units.find((u) => u.id === unitId);
    onChangeAssignments([
      ...rest,
      {
        raNumber,
        ceLetter,
        unitId,
        activityGroup: unit?.isDual ? "DUAL" : "AE1",
      },
    ]);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            3. Trazabilidad de Criterios de Evaluación (Centro vs. DUAL)
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Asigna cada CE a su UT del centro o a la UT de FEOE/DUAL y comprueba el mapa visual completo antes de exportar.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setMode("assign")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === "assign"
                ? "bg-blue-600 text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            <LayoutList className="h-3.5 w-3.5" />
            Asignar CEs
          </button>
          <button
            type="button"
            onClick={() => setMode("visual")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === "visual"
                ? "bg-blue-600 text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            Mapa visual (3 vistas)
          </button>
        </div>
      </div>

      {mode === "visual" ? (
        <TraceabilityVisualizer
          curriculum={curriculum}
          units={units}
          assignments={assignments}
          validation={validation}
          onJumpToEditor={() => setMode("assign")}
          onJumpToUnits={onGoToUnits || onBack}
        />
      ) : (
      <div className="space-y-4">
        {curriculum.ras.map((ra) => {
          const raSum = validation.raSummaries.find((s) => s.raNumber === ra.number);
          return (
            <div key={ra.number} className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                <h2 className="text-sm font-semibold text-zinc-900">
                  RA{ra.number}. {ra.title}
                </h2>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                    {raSum?.coveredCes ?? 0}/{ra.ces.length} CEs
                  </span>
                  <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-800">
                    Peso: {raSum?.totalWeight ?? 0}%
                    {raSum && raSum.dualWeight > 0 ? ` (${raSum.dualWeight}% DUAL)` : ""}
                  </span>
                </div>
              </div>

              <div className="mt-3 divide-y divide-zinc-100">
                {ra.ces.map((ce) => {
                  const current = assignments.find(
                    (a) => a.raNumber === ra.number && a.ceLetter === ce.letter
                  );
                  const isOrphan = !current;
                  return (
                    <div
                      key={ce.letter}
                      className={`flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between ${
                        isOrphan ? "bg-amber-50/70 px-2 rounded" : ""
                      }`}
                    >
                      <p className="text-xs text-zinc-700">
                        <strong className="mr-1.5 text-zinc-900">{ce.letter})</strong>
                        {ce.text}
                      </p>
                      <select
                        aria-label={`Asignar RA${ra.number} ${ce.letter}`}
                        value={current?.unitId || ""}
                        onChange={(e) => assignCe(ra.number, ce.letter, e.target.value)}
                        className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium ${
                          isOrphan
                            ? "border-amber-400 bg-white text-amber-900"
                            : units.find((u) => u.id === current?.unitId)?.isDual
                              ? "border-blue-300 bg-blue-50 text-blue-900"
                              : "border-zinc-300 bg-white text-zinc-800"
                        }`}
                      >
                        <option value="">— Sin asignar —</option>
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.isDual ? `UT ${u.number} · DUAL` : `UT ${u.number} · ${u.title.slice(0, 28)}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
        >
          ← Volver a UTs
        </button>
        <button
          type="button"
          onClick={onNext}
          className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          Continuar a Datos y Exportar →
        </button>
      </div>
    </div>
  );
}
