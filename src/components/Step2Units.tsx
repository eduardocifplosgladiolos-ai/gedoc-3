"use client";

import { useState } from "react";
import { Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import type { EvaluationItem, UnitOfWork, ValidationResult } from "@/lib/types";

interface Props {
  units: UnitOfWork[];
  validation: ValidationResult;
  onChangeUnits: (units: UnitOfWork[]) => void;
  onBack: () => void;
  onNext: () => void;
}

const INSTRUMENT_CATALOG = [
  "Prueba objetiva (Examen)",
  "Actividades en el aula",
  "Cuaderno de prácticas",
  "Prueba práctica de taller",
  "Producto / Práctica",
  "Rúbrica de observación",
  "Supuesto práctico",
  "Exposición oral",
  "Proyecto / Reto",
];

function getUnitItems(u: UnitOfWork): EvaluationItem[] {
  if (u.evaluationItems && u.evaluationItems.length > 0) return u.evaluationItems;
  const items: EvaluationItem[] = [];
  if (u.examWeight > 0)
    items.push({ id: `${u.id}-exam`, label: "Prueba objetiva (Examen)", weight: u.examWeight });
  if (u.activitiesWeight > 0)
    items.push({ id: `${u.id}-act`, label: "Actividades en el aula", weight: u.activitiesWeight });
  if (u.notebookWeight > 0)
    items.push({ id: `${u.id}-cuad`, label: "Cuaderno de prácticas", weight: u.notebookWeight });
  return items;
}

export function Step2Units({ units, validation, onChangeUnits, onBack, onNext }: Props) {
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);

  function updateUnit(id: string, patch: Partial<UnitOfWork>) {
    onChangeUnits(
      units.map((u) => {
        if (u.id !== id) return u;
        const next = { ...u, ...patch };
        if (patch.isDual === true) {
          next.examWeight = 0;
          next.activitiesWeight = 0;
          next.notebookWeight = 0;
          next.evaluationItems = undefined;
        }
        return next;
      })
    );
  }

  function applyPresetToAll(preset: "standard" | "practical") {
    onChangeUnits(
      units.map((u) => {
        if (u.isDual) return u;
        const w = u.weight;
        if (preset === "standard") {
          const exam = Math.round(w * 0.5);
          const act = Math.round(w * 0.25);
          const cuad = w - exam - act;
          return {
            ...u,
            examWeight: exam,
            activitiesWeight: act,
            notebookWeight: cuad,
            evaluationItems: undefined,
          };
        }
        // Practical preset: Prueba objetiva (40%) + Producto/Práctica (40%) + Rúbrica de observación (20%)
        const p1 = Math.round(w * 0.4);
        const p2 = Math.round(w * 0.4);
        const p3 = w - p1 - p2;
        return {
          ...u,
          evaluationItems: [
            { id: `${u.id}-p1`, label: "Prueba objetiva (Examen)", weight: p1 },
            { id: `${u.id}-p2`, label: "Producto / Práctica", weight: p2 },
            { id: `${u.id}-p3`, label: "Rúbrica de observación", weight: p3 },
          ].filter((x) => x.weight > 0),
        };
      })
    );
  }

  function addInstrumentToUnit(u: UnitOfWork, label: string) {
    if (!label) return;
    const current = getUnitItems(u);
    const sum = current.reduce((s, it) => s + it.weight, 0);
    const rem = Math.max(0, u.weight - sum);
    updateUnit(u.id, {
      evaluationItems: [...current, { id: `${u.id}-${Date.now()}`, label, weight: rem }],
    });
  }

  function updateUnitItem(u: UnitOfWork, itemId: string, patch: Partial<EvaluationItem>) {
    const current = getUnitItems(u);
    updateUnit(u.id, {
      evaluationItems: current.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    });
  }

  function removeUnitItem(u: UnitOfWork, itemId: string) {
    const current = getUnitItems(u).filter((it) => it.id !== itemId);
    updateUnit(u.id, { evaluationItems: current });
  }

  function addUnit() {
    const nextNum = units.reduce((max, u) => Math.max(max, u.number), 0) + 1;
    onChangeUnits([
      ...units,
      {
        id: `ut-${nextNum}-${Date.now()}`,
        number: nextNum,
        title: `Nueva Unidad de Trabajo ${nextNum}`,
        evaluation: "2ª",
        hours: 10,
        weight: 0,
        isDual: false,
        examWeight: 0,
        activitiesWeight: 0,
        notebookWeight: 0,
        procedures: [],
        concepts: [],
        teachingActivities: [],
      },
    ]);
  }

  function removeUnit(id: string) {
    onChangeUnits(units.filter((u) => u.id !== id));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            2. Unidades de Trabajo, Horas y Pruebas de Evaluación
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Ajusta tus UTs, aplica un preset de pruebas o personaliza los instrumentos de cada unidad.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyPresetToAll("standard")}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Preset Estándar (Prueba/Act./Cuad.)
          </button>
          <button
            type="button"
            onClick={() => applyPresetToAll("practical")}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Preset Práctico (Prueba/Producto/Rúbrica)
          </button>
          <button
            type="button"
            onClick={addUnit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Añadir UT
          </button>
        </div>
      </div>

      {validation.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {validation.warnings.map((w, i) => (
            <p key={i}>• {w}</p>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[740px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              <th className="px-3 py-2.5">UT</th>
              <th className="px-3 py-2.5">Título</th>
              <th className="px-3 py-2.5 text-center">Eval.</th>
              <th className="px-3 py-2.5 text-center">Horas</th>
              <th className="px-3 py-2.5 text-center">Peso %</th>
              <th className="px-3 py-2.5 text-center">Pruebas de evaluación</th>
              <th className="px-3 py-2.5 text-center">DUAL</th>
              <th className="px-2 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {units.map((u) => {
              const items = getUnitItems(u);
              const aeSum = u.isDual
                ? u.weight
                : u.evaluationItems && u.evaluationItems.length > 0
                  ? u.evaluationItems.reduce((s, it) => s + it.weight, 0)
                  : u.examWeight + u.activitiesWeight + u.notebookWeight;
              const mismatch = !u.isDual && aeSum !== u.weight;
              const isExpanded = expandedUnitId === u.id;

              return (
                <>
                  <tr key={u.id} className={u.isDual ? "bg-blue-50/40" : ""}>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        value={u.number}
                        onChange={(e) => updateUnit(u.id, { number: Number(e.target.value) || 1 })}
                        className="w-12 rounded border border-zinc-200 px-1.5 py-1 text-center font-semibold"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={u.title}
                        onChange={(e) => updateUnit(u.id, { title: e.target.value })}
                        className="w-full rounded border border-zinc-200 px-2 py-1 text-zinc-900"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <select
                        value={u.evaluation}
                        onChange={(e) => updateUnit(u.id, { evaluation: e.target.value as "1ª" | "2ª" | "3ª" })}
                        className="rounded border border-zinc-200 bg-white px-1.5 py-1"
                      >
                        <option value="1ª">1ª</option>
                        <option value="2ª">2ª</option>
                        <option value="3ª">3ª</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        value={u.hours}
                        onChange={(e) => updateUnit(u.id, { hours: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-14 rounded border border-zinc-200 px-1.5 py-1 text-center"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={u.weight}
                        onChange={(e) => updateUnit(u.id, { weight: Math.max(0, Number(e.target.value) || 0) })}
                        className={`w-14 rounded border px-1.5 py-1 text-center font-semibold ${
                          mismatch ? "border-red-400 bg-red-50 text-red-800" : "border-zinc-200"
                        }`}
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      {u.isDual ? (
                        <span className="text-[11px] font-medium text-blue-800">
                          Diario DUAL ({u.weight}%)
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setExpandedUnitId(isExpanded ? null : u.id)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                            mismatch
                              ? "border-red-300 bg-red-50 text-red-800"
                              : isExpanded
                                ? "border-blue-600 bg-blue-50 text-blue-800"
                                : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                          }`}
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          {items.length} pruebas · {aeSum}%
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={u.isDual}
                        onChange={(e) => updateUnit(u.id, { isDual: e.target.checked })}
                        className="h-4 w-4 accent-blue-700"
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeUnit(u.id)}
                        title="Eliminar UT"
                        className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>

                  {isExpanded && !u.isDual && (
                    <tr key={`${u.id}-details`} className="bg-zinc-50/80">
                      <td colSpan={8} className="px-4 py-3">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-600">
                              Pruebas de evaluación de UT {u.number} (suma actual: {aeSum}% / objetivo: {u.weight}%)
                            </span>
                            <select
                              value=""
                              onChange={(e) => addInstrumentToUnit(u, e.target.value)}
                              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-800"
                            >
                              <option value="">+ Añadir prueba de evaluación…</option>
                              {INSTRUMENT_CATALOG.map((inst) => (
                                <option key={inst} value={inst}>
                                  {inst}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5"
                              >
                                <input
                                  type="text"
                                  value={item.label}
                                  onChange={(e) =>
                                    updateUnitItem(u, item.id, { label: e.target.value })
                                  }
                                  className="min-w-0 flex-1 border-none bg-transparent text-xs text-zinc-800 focus:outline-none"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={item.weight}
                                  onChange={(e) =>
                                    updateUnitItem(u, item.id, {
                                      weight: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-12 rounded border border-zinc-200 px-1 py-0.5 text-center font-semibold"
                                />
                                <span className="text-zinc-500">%</span>
                                <button
                                  type="button"
                                  onClick={() => removeUnitItem(u, item.id)}
                                  className="rounded p-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
        >
          ← Volver
        </button>
        <button
          type="button"
          onClick={onNext}
          className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          Continuar a Trazabilidad de CEs →
        </button>
      </div>
    </div>
  );
}
