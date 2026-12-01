"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileCheck2,
  FolderUp,
  Layers,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  buildGenericTemplate,
  getDefaultSectionText,
  getEffectiveSectionText,
  parseGenericTemplateJson,
  PD_SECTIONS,
} from "@/lib/pd-sections";
import type {
  CalendarConfig,
  CenterDefaults,
  CurriculumModule,
  PdDraft,
  ValidationResult,
} from "@/lib/types";

interface Props {
  sectionNumber: number;
  draft: PdDraft;
  curriculum: CurriculumModule;
  calendar: CalendarConfig;
  center: CenterDefaults;
  validation: ValidationResult;
  onSelectSection: (num: number) => void;
  onUpdateDraft: (patch: Partial<PdDraft>) => void;
  onGoToExport: () => void;
}

export function SectionEditor({
  sectionNumber,
  draft,
  curriculum,
  calendar,
  center,
  validation,
  onSelectSection,
  onUpdateDraft,
  onGoToExport,
}: Props) {
  const meta = PD_SECTIONS.find((s) => s.number === sectionNumber) || PD_SECTIONS[0];
  const [templateName, setTemplateName] = useState(
    `Plantilla_${center.centerName.replace(/\s+/g, "_")}`
  );
  const [templateMsg, setTemplateMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const defaultText = useMemo(
    () => getDefaultSectionText(sectionNumber, draft, curriculum, calendar, center, validation),
    [sectionNumber, draft, curriculum, calendar, center, validation]
  );

  const effectiveText = useMemo(
    () => getEffectiveSectionText(sectionNumber, draft, curriculum, calendar, center, validation),
    [sectionNumber, draft, curriculum, calendar, center, validation]
  );

  const isCustomized = Boolean(
    draft.sectionOverrides?.[sectionNumber] &&
      draft.sectionOverrides[sectionNumber].trim().length > 0 &&
      draft.sectionOverrides[sectionNumber].trim() !== defaultText.trim()
  );

  function handleTextChange(val: string) {
    const nextOverrides = { ...(draft.sectionOverrides || {}) };
    if (val.trim() === "" || val.trim() === defaultText.trim()) {
      delete nextOverrides[sectionNumber];
    } else {
      nextOverrides[sectionNumber] = val;
    }
    onUpdateDraft({ sectionOverrides: nextOverrides });
  }

  function handleResetSection() {
    const nextOverrides = { ...(draft.sectionOverrides || {}) };
    delete nextOverrides[sectionNumber];
    onUpdateDraft({ sectionOverrides: nextOverrides });
  }

  function handleExportTemplate() {
    const tpl = buildGenericTemplate(draft, templateName);
    const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(tpl.name || "plantilla-gedoc3").replace(/[^a-zA-Z0-9_-]+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const count = Object.keys(tpl.genericOverrides).length;
    setTemplateMsg({
      type: "ok",
      text: `Plantilla exportada (${count} apartado(s) genérico(s) personalizado(s) + recursos).`,
    });
  }

  async function handleImportTemplate(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const res = parseGenericTemplateJson(raw);
      if (!res.ok) {
        setTemplateMsg({ type: "err", text: res.error });
        return;
      }
      const nextOverrides = { ...(draft.sectionOverrides || {}) };
      for (const [k, v] of Object.entries(res.template.genericOverrides)) {
        nextOverrides[Number(k)] = v;
      }
      onUpdateDraft({
        sectionOverrides: nextOverrides,
        ...(res.template.spaces ? { spaces: res.template.spaces } : {}),
        ...(res.template.materials ? { materials: res.template.materials } : {}),
        ...(res.template.itEquipment ? { itEquipment: res.template.itEquipment } : {}),
      });
      setTemplateMsg({
        type: "ok",
        text: `Plantilla «${res.template.name}» aplicada a los apartados genéricos sin tocar tus RAs ni UTs.`,
      });
    } catch {
      setTemplateMsg({ type: "err", text: "No se pudo importar el archivo de plantilla." });
    } finally {
      e.target.value = "";
    }
  }

  const linesCount = effectiveText.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
  const wordsCount = effectiveText.trim() ? effectiveText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                meta.scope === "generic"
                  ? "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-500/35 dark:bg-violet-950/60 dark:text-violet-300"
                  : "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/35 dark:bg-blue-950/60 dark:text-blue-300"
              }`}
            >
              <Layers className="h-3 w-3" />
              {meta.scope === "generic"
                ? "Apartado genérico (Plantilla de centro)"
                : `Específico del módulo (${curriculum.acronym})`}
            </span>
            {isCustomized ? (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                Editado en vivo
              </span>
            ) : (
              <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-600">
                Texto base oficial
              </span>
            )}
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-zinc-900">
            {meta.title}
          </h1>
          <p className="mt-0.5 text-sm text-zinc-600">{meta.description}</p>
        </div>

        <div className="flex items-center gap-2">
          {isCustomized && (
            <button
              type="button"
              onClick={handleResetSection}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restablecer original
            </button>
          )}
          <button
            type="button"
            onClick={onGoToExport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Exportar PD
          </button>
        </div>
      </div>

      {/* Main Editable Text Box */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            Redacta o revisa directamente el texto que saldrá en tu documento (.odt y .docx):
          </span>
          <span className="tabular-nums">
            {linesCount} párrafo(s) · {wordsCount} palabras
          </span>
        </div>

        <textarea
          aria-label={`Editor en vivo del apartado ${sectionNumber}`}
          rows={11}
          value={effectiveText}
          onChange={(e) => handleTextChange(e.target.value)}
          className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-sm leading-relaxed text-zinc-900 focus:border-blue-500"
        />

        {/* Contextual structured helpers where relevant */}
        {sectionNumber === 9 && (
          <div className="grid gap-2 border-t border-zinc-100 pt-3 sm:grid-cols-3 text-xs">
            <label className="space-y-1 text-zinc-700">
              <span>1.er trimestre</span>
              <input
                type="text"
                value={draft.extracurricular.t1}
                onChange={(e) =>
                  onUpdateDraft({ extracurricular: { ...draft.extracurricular, t1: e.target.value } })
                }
                placeholder="Sin actividad prevista"
                className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1 text-zinc-700">
              <span>2.º trimestre</span>
              <input
                type="text"
                value={draft.extracurricular.t2}
                onChange={(e) =>
                  onUpdateDraft({ extracurricular: { ...draft.extracurricular, t2: e.target.value } })
                }
                placeholder="Ej. Visita técnica"
                className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1 text-zinc-700">
              <span>3.er trimestre</span>
              <input
                type="text"
                value={draft.extracurricular.t3}
                onChange={(e) =>
                  onUpdateDraft({ extracurricular: { ...draft.extracurricular, t3: e.target.value } })
                }
                placeholder="Sin actividad prevista"
                className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5"
              />
            </label>
          </div>
        )}

        {sectionNumber === 10 && (
          <div className="grid gap-2 border-t border-zinc-100 pt-3 sm:grid-cols-3 text-xs">
            <label className="space-y-1 text-zinc-700">
              <span>1.er trimestre</span>
              <input
                type="text"
                value={draft.complementary.t1}
                onChange={(e) =>
                  onUpdateDraft({ complementary: { ...draft.complementary, t1: e.target.value } })
                }
                placeholder="Sin actividad prevista"
                className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1 text-zinc-700">
              <span>2.º trimestre</span>
              <input
                type="text"
                value={draft.complementary.t2}
                onChange={(e) =>
                  onUpdateDraft({ complementary: { ...draft.complementary, t2: e.target.value } })
                }
                placeholder="Ej. Charla técnica"
                className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1 text-zinc-700">
              <span>3.er trimestre</span>
              <input
                type="text"
                value={draft.complementary.t3}
                onChange={(e) =>
                  onUpdateDraft({ complementary: { ...draft.complementary, t3: e.target.value } })
                }
                placeholder="Sin actividad prevista"
                className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5"
              />
            </label>
          </div>
        )}

        {sectionNumber === 14 && (
          <div className="grid gap-3 border-t border-zinc-100 pt-3 sm:grid-cols-3 text-xs">
            <label className="space-y-1 text-zinc-700">
              <span className="font-semibold">Espacios (1 por línea)</span>
              <textarea
                rows={4}
                value={draft.spaces.join("\n")}
                onChange={(e) =>
                  onUpdateDraft({
                    spaces: e.target.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full rounded-md border border-zinc-300 p-2"
              />
            </label>
            <label className="space-y-1 text-zinc-700">
              <span className="font-semibold">Materiales y equipamiento</span>
              <textarea
                rows={4}
                value={draft.materials.join("\n")}
                onChange={(e) =>
                  onUpdateDraft({
                    materials: e.target.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full rounded-md border border-zinc-300 p-2"
              />
            </label>
            <label className="space-y-1 text-zinc-700">
              <span className="font-semibold">Equipos TIC</span>
              <textarea
                rows={4}
                value={draft.itEquipment.join("\n")}
                onChange={(e) =>
                  onUpdateDraft({
                    itEquipment: e.target.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full rounded-md border border-zinc-300 p-2"
              />
            </label>
          </div>
        )}

        {([1, 2, 3, 8, 11, 12, 13] as number[]).includes(sectionNumber) && (
          <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
            <strong className="text-zinc-800">Nota de exportación:</strong> en la PD final (.odt y .docx), este texto se acompaña automáticamente de las tablas oficiales correspondientes de este apartado (
            {sectionNumber === 12
              ? "5 valores con sus logotipos"
              : sectionNumber === 13
                ? "5 Ejes RED InnovAS con logotipo"
                : sectionNumber === 11
                  ? `${draft.units.length} fichas de UT + Cuadro Resumen + Tabla de Pesos`
                  : sectionNumber === 8
                    ? "Secuenciación por evaluación y calendario FEOE"
                    : sectionNumber === 3
                      ? `${curriculum.ras.length} RAs y ${validation.totalCes} CEs del BOE`
                      : "Anexo I de Competencias y Objetivos"}
            ).
          </p>
        )}
      </div>

      {/* Reusable Template Definition / Export Bar */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Definir y compartir plantilla genérica (.json)
            </h2>
            <p className="text-xs text-zinc-600">
              Guarda solo los apartados genéricos (4, 5, 6, 7, 12, 13) y recursos para reutilizarlos en otros módulos sin sobreescribir RAs ni UTs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            placeholder="Nombre de tu plantilla (ej. Plantilla Sanidad 26-27)"
            className="min-w-[220px] flex-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={handleExportTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar plantilla (.json)
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50">
            <FolderUp className="h-3.5 w-3.5" />
            Cargar plantilla (.json)
            <input type="file" accept=".json" onChange={handleImportTemplate} className="hidden" />
          </label>
        </div>

        {templateMsg && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
              templateMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            {templateMsg.text}
          </div>
        )}
      </div>

      {/* Bottom section pagination */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          disabled={sectionNumber <= 1}
          onClick={() => onSelectSection(Math.max(1, sectionNumber - 1))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Apartado anterior
        </button>

        <button
          type="button"
          disabled={sectionNumber >= 14}
          onClick={() => onSelectSection(Math.min(14, sectionNumber + 1))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
        >
          Siguiente apartado
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
