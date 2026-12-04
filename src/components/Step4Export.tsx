"use client";

import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Download, GraduationCap, Save, X } from "lucide-react";
import type { CurriculumModule, PdDraft, ValidationResult } from "@/lib/types";

interface Props {
  draft: PdDraft;
  curriculum: CurriculumModule;
  cycleModules: CurriculumModule[];
  validation: ValidationResult;
  moduleAcronym: string;
  onUpdateDraft: (patch: Partial<PdDraft>) => void;
  onExportSuccess?: () => void;
  onBack: () => void;
}

function parseSelectedKeyModules(raw: string): string[] {
  const matches = Array.from(raw.matchAll(/«([^»]+)»/g)).map((m) => m[1].trim());
  if (matches.length > 0) return matches;
  if (!raw.trim()) return [];
  return raw
    .split(/\s+y\s+|,\s*/)
    .map((s) => s.replace(/[«»""]/g, "").trim())
    .filter(Boolean);
}

function formatKeyModules(list: string[]): string {
  if (list.length === 0) return "";
  if (list.length === 1) return `«${list[0]}»`;
  const quoted = list.map((m) => `«${m}»`);
  return `${quoted.slice(0, -1).join(", ")} y ${quoted[quoted.length - 1]}`;
}

export function Step4Export({
  draft,
  curriculum,
  cycleModules,
  validation,
  moduleAcronym,
  onUpdateDraft,
  onExportSuccess,
  onBack,
}: Props) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedKeyModules = useMemo(
    () => parseSelectedKeyModules(draft.keyModules),
    [draft.keyModules]
  );

  const prlOptions = useMemo(() => {
    const opts: string[] = [];
    for (const u of draft.units.filter((x) => !x.isDual)) {
      const rasInUnit = Array.from(
        new Set(draft.ceAssignments.filter((a) => a.unitId === u.id).map((a) => a.raNumber))
      ).sort((a, b) => a - b);
      const raLabel = rasInUnit.length > 0 ? `RA${rasInUnit.join(", RA")}` : "PRL";
      opts.push(`UT ${u.number} / ${raLabel}`);
    }
    if (draft.prlUnitLabel && !opts.includes(draft.prlUnitLabel)) {
      opts.unshift(draft.prlUnitLabel);
    }
    opts.push("Formación básica en PRL (transversal)");
    return opts;
  }, [draft.units, draft.ceAssignments, draft.prlUnitLabel]);

  function addKeyModule(modName: string) {
    if (!modName || selectedKeyModules.includes(modName)) return;
    onUpdateDraft({ keyModules: formatKeyModules([...selectedKeyModules, modName]) });
  }

  function removeKeyModule(modName: string) {
    onUpdateDraft({
      keyModules: formatKeyModules(selectedKeyModules.filter((m) => m !== modName)),
    });
  }

  async function handleGenerateFile(format: "odt" | "docx" | "mbz") {
    setGenerating(true);
    setError(null);
    try {
      const endpoint =
        format === "odt"
          ? "/api/generate-odt"
          : format === "mbz"
            ? "/api/generate-mbz"
            : "/api/generate-docx";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo generar el documento.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        format === "mbz"
          ? `${moduleAcronym}_AulaMoodle_${draft.schoolYear}.mbz`
          : `${moduleAcronym}_PD_${draft.schoolYear}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      onExportSuccess?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error generando el documento.");
    } finally {
      setGenerating(false);
    }
  }

  function handleSaveJson() {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${moduleAcronym}_borrador_${draft.schoolYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          4. Datos propios y generación de la PD oficial
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Completa solo los detalles específicos de tu módulo y descarga el documento oficial <strong>.docx</strong> listo para Word o Google Docs.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-zinc-900">Acceso a FEOE / DUAL (Ap. 6.1)</h2>

          <div className="space-y-2">
            <label className="block text-xs text-zinc-700">
              Módulos procedimentales llave ({curriculum.cycleShort})
              <select
                aria-label="Añadir módulo procedimental llave"
                value=""
                onChange={(e) => addKeyModule(e.target.value)}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
              >
                <option value="">+ Seleccionar módulo llave del ciclo…</option>
                {cycleModules.map((m) => (
                  <option key={m.id} value={m.name} disabled={selectedKeyModules.includes(m.name)}>
                    {m.acronym} ({m.code}) · {m.name}
                  </option>
                ))}
              </select>
            </label>

            {selectedKeyModules.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedKeyModules.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-900"
                  >
                    {name}
                    <button
                      type="button"
                      onClick={() => removeKeyModule(name)}
                      aria-label={`Quitar ${name}`}
                      className="rounded p-0.5 hover:bg-blue-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-zinc-700">
              Evaluación requerida
              <select
                value={draft.keyModulesEval}
                onChange={(e) => onUpdateDraft({ keyModulesEval: e.target.value as "primera" | "segunda" })}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="primera">Primera evaluación</option>
                <option value="segunda">Segunda evaluación</option>
              </select>
            </label>
            <label className="block text-xs text-zinc-700">
              UT / RA de PRL
              <select
                aria-label="UT / RA de PRL"
                value={draft.prlUnitLabel}
                onChange={(e) => onUpdateDraft({ prlUnitLabel: e.target.value })}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {prlOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-zinc-900">Extraescolares (Ap. 9)</h2>
          <input
            type="text"
            placeholder="1.er trimestre"
            value={draft.extracurricular.t1}
            onChange={(e) => onUpdateDraft({ extracurricular: { ...draft.extracurricular, t1: e.target.value } })}
            className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs"
          />
          <input
            type="text"
            placeholder="2.º trimestre"
            value={draft.extracurricular.t2}
            onChange={(e) => onUpdateDraft({ extracurricular: { ...draft.extracurricular, t2: e.target.value } })}
            className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs"
          />
          <input
            type="text"
            placeholder="3.er trimestre"
            value={draft.extracurricular.t3}
            onChange={(e) => onUpdateDraft({ extracurricular: { ...draft.extracurricular, t3: e.target.value } })}
            className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Estado final de trazabilidad */}
      <div
        className={`rounded-xl border p-5 ${
          validation.isValid
            ? "border-emerald-200 bg-emerald-50/70"
            : "border-amber-200 bg-amber-50/70"
        }`}
      >
        <div className="flex items-start gap-3">
          {validation.isValid ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          )}
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-zinc-900">
              {validation.isValid
                ? "Trazabilidad verificada al 100 % — lista para exportar."
                : "Hay algunos avisos pendientes (puedes corregirlos en los pasos 2 y 3 o exportar igualmente):"}
            </p>
            <p className="text-zinc-700">
              {Object.entries(validation.instrumentTotals)
                .map(([label, pct]) => `${label}: ${pct}%`)
                .join(" · ")}
            </p>
            {validation.errors.map((err, i) => (
              <p key={i} className="text-red-800">
                • {err}
              </p>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
        >
          ← Volver a CEs
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSaveJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            <Save className="h-4 w-4" />
            Borrador (.json)
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerateFile("docx")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            Word / Docs (.docx)
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerateFile("mbz")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
          >
            <GraduationCap className="h-4 w-4" />
            Aula Moodle 4.5 (.mbz)
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerateFile("odt")}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {generating ? "Generando…" : "Generar PD LibreOffice (.odt)"}
          </button>
        </div>
      </div>
    </div>
  );
}
