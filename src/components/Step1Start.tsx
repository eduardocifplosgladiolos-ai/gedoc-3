"use client";

import { useMemo, useState } from "react";
import { BookOpen, CalendarDays, FileUp, FolderOpen, Network, Sparkles } from "lucide-react";
import type { CalendarConfig, CourseLevel, CurriculumModule, PdDraft, ValidationResult } from "@/lib/types";
import { parseDraftJson } from "@/lib/storage";
import { TraceabilityVisualizer } from "./TraceabilityVisualizer";

interface Props {
  catalog: CurriculumModule[];
  draft: PdDraft;
  curriculum: CurriculumModule;
  validation: ValidationResult;
  onSelectPreset: (moduleId: "rsa-0857" | "rte-0854") => void;
  onStartFromScratch: (curriculum: CurriculumModule) => void;
  onAddImportedModules: (modules: CurriculumModule[]) => void;
  onApplyPreviousPd: (parsed: {
    units: PdDraft["units"];
    ceAssignments: PdDraft["ceAssignments"];
    summary: string;
  }) => void;
  onLoadJsonDraft: (draft: PdDraft) => void;
  onUpdateMeta: (patch: Partial<PdDraft>) => void;
  onApplyCalendar: (calendar: CalendarConfig | undefined, schoolYear?: string) => void;
  onGoToStep3: () => void;
  onNext: () => void;
}

export function Step1Start({
  catalog,
  draft,
  curriculum,
  validation,
  onSelectPreset,
  onStartFromScratch,
  onAddImportedModules,
  onApplyPreviousPd,
  onLoadJsonDraft,
  onUpdateMeta,
  onApplyCalendar,
  onGoToStep3,
  onNext,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selectedRaNum, setSelectedRaNum] = useState<string>("all");
  const [showCurriculumImport, setShowCurriculumImport] = useState(false);
  const [boeUrl, setBoeUrl] = useState("");
  const [curText, setCurText] = useState("");
  const [curName, setCurName] = useState("");
  const [curAcronym, setCurAcronym] = useState("");
  const [curCode, setCurCode] = useState("");
  const [curLevel, setCurLevel] = useState<CourseLevel>("2GS");

  const allModules = useMemo(() => {
    if (draft.customCurriculum && !catalog.some((m) => m.id === draft.customCurriculum!.id)) {
      return [...catalog, draft.customCurriculum];
    }
    return catalog;
  }, [catalog, draft.customCurriculum]);

  const families = useMemo(
    () => Array.from(new Set(allModules.map((m) => m.family))),
    [allModules]
  );

  const [selectedFamily, setSelectedFamily] = useState<string>(curriculum.family);
  const cycles = useMemo(
    () =>
      Array.from(
        new Set(allModules.filter((m) => m.family === selectedFamily).map((m) => m.cycleShort))
      ),
    [allModules, selectedFamily]
  );

  const [selectedCycle, setSelectedCycle] = useState<string>(curriculum.cycleShort);
  const filteredModules = useMemo(
    () =>
      allModules.filter(
        (m) => m.family === selectedFamily && m.cycleShort === selectedCycle
      ),
    [allModules, selectedFamily, selectedCycle]
  );

  function handleFamilyChange(family: string) {
    setSelectedFamily(family);
    const firstCycle = allModules.find((m) => m.family === family)?.cycleShort || "";
    setSelectedCycle(firstCycle);
    const firstMod = allModules.find(
      (m) => m.family === family && m.cycleShort === firstCycle
    );
    if (firstMod) {
      onStartFromScratch(firstMod);
      setSelectedRaNum("all");
      setFeedback({
        type: "ok",
        text: `Propuestas ${firstMod.ras.length} UTs iniciales (1 por cada RA) con pesos repartidos al 100 %.`,
      });
    }
  }

  function handleCycleChange(cycle: string) {
    setSelectedCycle(cycle);
    const firstMod = allModules.find(
      (m) => m.family === selectedFamily && m.cycleShort === cycle
    );
    if (firstMod) {
      onStartFromScratch(firstMod);
      setSelectedRaNum("all");
      setFeedback({
        type: "ok",
        text: `Propuestas ${firstMod.ras.length} UTs iniciales (1 por cada RA) con pesos repartidos al 100 %.`,
      });
    }
  }

  function handleModuleChange(moduleId: string) {
    const mod = allModules.find((m) => m.id === moduleId);
    if (!mod) return;
    onStartFromScratch(mod);
    setSelectedRaNum("all");
    setFeedback({
      type: "ok",
      text: `${mod.acronym}: propuestas ${mod.ras.length} UTs iniciales (1 por cada RA) con pesos repartidos a partes iguales (100 %).`,
    });
  }

  async function handleUploadCalendarPdf(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/parse-calendar", { method: "POST", body: fd });
      const data = await res.json();
      if (!data.ok || !data.calendar) {
        setFeedback({
          type: "err",
          text: data.error || "No se pudo leer el calendario escolar del PDF.",
        });
      } else {
        onApplyCalendar(data.calendar, data.schoolYear);
        setFeedback({ type: "ok", text: data.summary });
      }
    } catch {
      setFeedback({ type: "err", text: "Error de red al procesar el PDF del calendario escolar." });
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  async function handleUploadPreviousPd(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/parse-previous-pd", { method: "POST", body: fd });
      const data = await res.json();
      if (!data.ok) {
        setFeedback({ type: "err", text: data.error || "No se pudo leer la PD anterior." });
      } else {
        onApplyPreviousPd({
          units: data.units,
          ceAssignments: data.ceAssignments,
          summary: data.summary,
        });
        setFeedback({ type: "ok", text: data.summary });
      }
    } catch {
      setFeedback({ type: "err", text: "Error de conexión al procesar el archivo." });
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseDraftJson(text);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error });
    } else {
      onLoadJsonDraft(res.draft);
      setFeedback({ type: "ok", text: `Borrador cargado (${res.draft.units.length} UTs).` });
    }
    e.target.value = "";
  }

  async function handleImportBoe() {
    if (!boeUrl.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/import-boe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlOrId: boeUrl }),
      });
      const data = await res.json();
      if (!data.ok) {
        setFeedback({ type: "err", text: data.error || "No se pudo importar desde el BOE." });
      } else {
        setSelectedFamily(data.family);
        setSelectedCycle(data.cycleName);
        onAddImportedModules(data.modules);
        setShowCurriculumImport(false);
        setSelectedRaNum("all");
        setBoeUrl("");
        setFeedback({
          type: "ok",
          text: `Importado del BOE (${data.boeId}): ${data.cycleName} — ${data.modules.length} módulos cargados en los desplegables.`,
        });
      }
    } catch {
      setFeedback({ type: "err", text: "Error al conectar con el BOE." });
    } finally {
      setBusy(false);
    }
  }

  async function handleImportCurriculumText() {
    if (!curText.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/parse-curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: curText,
          meta: { name: curName, acronym: curAcronym, code: curCode, level: curLevel },
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setFeedback({ type: "err", text: data.error });
      } else {
        setSelectedFamily(data.curriculum.family);
        setSelectedCycle(data.curriculum.cycleShort);
        onStartFromScratch(data.curriculum);
        setShowCurriculumImport(false);
        setSelectedRaNum("all");
        setFeedback({
          type: "ok",
          text: `Currículo importado: ${data.curriculum.ras.length} RAs → ${data.curriculum.ras.length} UTs iniciales repartidas al 100 %.`,
        });
      }
    } catch {
      setFeedback({ type: "err", text: "Error al importar el currículo." });
    } finally {
      setBusy(false);
    }
  }

  const activeRaObj =
    selectedRaNum === "all"
      ? null
      : curriculum.ras.find((r) => String(r.number) === selectedRaNum) || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          1. Selecciona el módulo y punto de partida
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Elige Familia, Ciclo y Módulo para partir automáticamente de 1 UT por cada RA (pesos iguales al 100 %), o sube la PD del año anterior.
        </p>
      </div>

      {/* Buscador desplegable en cascada: Familia → Ciclo → Módulo → RAs */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-zinc-900">Buscador normativo de módulos</span>
          <button
            type="button"
            onClick={() => setShowCurriculumImport((v) => !v)}
            className="text-xs font-medium text-blue-700 hover:underline"
          >
            {showCurriculumImport ? "Ocultar importador TodoFP/BOE" : "+ Importar otro módulo (TodoFP / BOE)"}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-medium text-zinc-700">
            Familia profesional
            <select
              aria-label="Familia profesional"
              value={selectedFamily}
              onChange={(e) => handleFamilyChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-900"
            >
              {families.map((fam) => (
                <option key={fam} value={fam}>
                  {fam}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-zinc-700">
            Ciclo formativo
            <select
              aria-label="Ciclo formativo"
              value={selectedCycle}
              onChange={(e) => handleCycleChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-900"
            >
              {cycles.map((cyc) => (
                <option key={cyc} value={cyc}>
                  {cyc}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-zinc-700">
            Módulo
            <select
              aria-label="Módulo"
              value={curriculum.id}
              onChange={(e) => handleModuleChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-900"
            >
              {filteredModules.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  {mod.acronym} ({mod.code}) · {mod.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-zinc-700">
            RAs del módulo ({curriculum.ras.length})
            <select
              aria-label="Resultados de Aprendizaje"
              value={selectedRaNum}
              onChange={(e) => setSelectedRaNum(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-900"
            >
              <option value="all">Ver todos ({curriculum.ras.length} RAs · {curriculum.ras.reduce((s, r) => s + r.ces.length, 0)} CEs)</option>
              {curriculum.ras.map((ra) => (
                <option key={ra.number} value={String(ra.number)}>
                  RA{ra.number} ({ra.ces.length} CEs) · {ra.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Vista rápida del RA seleccionado */}
        {activeRaObj && (
          <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs">
            <p className="font-semibold text-zinc-900">
              RA{activeRaObj.number}. {activeRaObj.title}
            </p>
            <ul className="mt-1.5 space-y-1 text-zinc-600">
              {activeRaObj.ces.map((ce) => (
                <li key={ce.letter}>
                  <strong className="text-zinc-800">{ce.letter})</strong> {ce.text}
                </li>
              ))}
            </ul>
          </div>
        )}

        {showCurriculumImport && (
          <div className="mt-4 space-y-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-zinc-900">
                Opción rápida: pegar enlace o código del BOE del Real Decreto del Título
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={boeUrl}
                  onChange={(e) => setBoeUrl(e.target.value)}
                  placeholder="https://www.boe.es/diario_boe/txt.php?id=BOE-A-2013-13162"
                  className="flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busy || !boeUrl.trim()}
                  onClick={handleImportBoe}
                  className="rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {busy ? "Importando del BOE…" : "Importar ciclo del BOE"}
                </button>
              </div>
            </div>

            <div className="border-t border-zinc-200 pt-3 space-y-2">
              <p className="text-xs font-medium text-zinc-700">
                O pegar manualmente RAs y CEs de un módulo suelto:
              </p>
            <div className="grid gap-2 sm:grid-cols-4">
              <input
                value={curAcronym}
                onChange={(e) => setCurAcronym(e.target.value)}
                placeholder="Siglas (ej. PPR)"
                className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={curCode}
                onChange={(e) => setCurCode(e.target.value)}
                placeholder="Código MEC"
                className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={curName}
                onChange={(e) => setCurName(e.target.value)}
                placeholder="Nombre del módulo"
                className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <select
                value={curLevel}
                onChange={(e) => setCurLevel(e.target.value as CourseLevel)}
                className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="1GS">1º CFGS</option>
                <option value="2GS">2º CFGS</option>
                <option value="1GM">1º CFGM</option>
                <option value="2GM">2º CFGM</option>
              </select>
            </div>
            <textarea
              rows={5}
              value={curText}
              onChange={(e) => setCurText(e.target.value)}
              placeholder={"1. Obtiene modelos...\nCriterios de evaluación:\na) Se han...\nb) Se ha..."}
              className="w-full rounded-md border border-zinc-300 bg-white p-2.5 text-xs font-mono"
            />
            <button
              type="button"
              disabled={busy || !curText.trim()}
              onClick={handleImportCurriculumText}
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? "Importando…" : "Extraer RAs y proponer UTs"}
            </button>
            </div>
          </div>
        )}

        {/* Horas semanales + botón rápido de PD piloto */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 text-xs">
          <label className="flex items-center gap-2 text-zinc-700">
            Horas semanales:
            <input
              type="number"
              min={1}
              max={20}
              value={draft.weeklyHours}
              onChange={(e) => onUpdateMeta({ weeklyHours: Math.max(1, Number(e.target.value) || 1) })}
              className="w-16 rounded-md border border-zinc-300 px-2 py-1 text-center font-medium text-zinc-900"
            />
          </label>

          {(curriculum.id === "rsa-0857" || curriculum.id === "rte-0854") && (
            <button
              type="button"
              onClick={() => {
                onSelectPreset(curriculum.id as "rsa-0857" | "rte-0854");
                setFeedback({
                  type: "ok",
                  text: `Cargada la PD 2026–2027 completa de ${curriculum.acronym} (85 % centro + 15 % DUAL).`,
                });
              }}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Cargar PD 2026–2027 ya cerrada de {curriculum.acronym} (con DUAL)
            </button>
          )}
        </div>
      </div>

      {/* Puertas de entrada */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className={`flex flex-col justify-between rounded-xl border p-4 transition ${
            draft.customCalendar
              ? "border-emerald-300 bg-emerald-50/40"
              : "border-zinc-200 bg-white hover:border-blue-400"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <CalendarDays className="h-5 w-5 text-blue-700" />
              {draft.customCalendar && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  {draft.customCalendar.schoolYear}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm font-semibold text-zinc-900">Calendario escolar (PDF)</p>
            <p className="mt-1 text-xs text-zinc-600">
              {draft.customCalendar
                ? `Aplicado (${draft.customCalendar.levels[draft.level]?.feoeRange || draft.schoolYear}).`
                : "Sube el calendario escolar del curso para actualizar fechas de evaluaciones y FEOE."}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <label className="cursor-pointer text-xs font-medium text-blue-700 hover:underline">
              {busy ? "Leyendo PDF…" : draft.customCalendar ? "Cambiar PDF →" : "Subir calendario .pdf →"}
              <input
                type="file"
                accept=".pdf"
                onChange={handleUploadCalendarPdf}
                className="hidden"
              />
            </label>
            {draft.customCalendar && (
              <button
                type="button"
                onClick={() => {
                  onApplyCalendar(undefined, "2026-2027");
                  setFeedback({
                    type: "ok",
                    text: "Restablecido el calendario oficial 2026-2027 del CIFP Los Gladiolos.",
                  });
                }}
                className="text-[11px] font-medium text-zinc-500 hover:text-zinc-800"
              >
                Restablecer
              </button>
            )}
          </div>
        </div>

        <label className="flex cursor-pointer flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-blue-400">
          <div>
            <FileUp className="h-5 w-5 text-blue-700" />
            <p className="mt-2 text-sm font-semibold text-zinc-900">Subir PD del año anterior</p>
            <p className="mt-1 text-xs text-zinc-600">
              Sube tu PDF o .docx oficial para trabajar sobre las UTs, horas y pesos del curso pasado.
            </p>
          </div>
          <span className="mt-3 inline-block text-xs font-medium text-blue-700">
            {busy ? "Leyendo archivo…" : "Seleccionar PDF o .docx →"}
          </span>
          <input
            type="file"
            accept=".docx,.pdf"
            onChange={handleUploadPreviousPd}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={() => {
            onStartFromScratch(curriculum);
            setFeedback({
              type: "ok",
              text: `Reiniciadas ${curriculum.ras.length} UTs (1 por cada RA) con pesos repartidos a partes iguales (100 %).`,
            });
          }}
          className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 text-left transition hover:border-zinc-400"
        >
          <div>
            <BookOpen className="h-5 w-5 text-zinc-700" />
            <p className="mt-2 text-sm font-semibold text-zinc-900">Restablecer 1 UT por RA</p>
            <p className="mt-1 text-xs text-zinc-600">
              Genera una UT por cada RA del módulo con porcentajes repartidos a partes iguales (100 %).
            </p>
          </div>
          <span className="mt-3 text-xs font-medium text-zinc-800">Proponer UTs desde RAs →</span>
        </button>

        <label className="flex cursor-pointer flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-400">
          <div>
            <FolderOpen className="h-5 w-5 text-zinc-700" />
            <p className="mt-2 text-sm font-semibold text-zinc-900">Abrir borrador (.json)</p>
            <p className="mt-1 text-xs text-zinc-600">
              Continúa un borrador guardado otro día sin necesidad de cuenta ni contraseña.
            </p>
          </div>
          <span className="mt-3 inline-block text-xs font-medium text-zinc-800">Cargar archivo .json →</span>
          <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
        </label>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* Visión general interactiva: Mapas visuales de trazabilidad */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-blue-600" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Visión general y mapa de trazabilidad ({draft.units.length} Unidades de Trabajo)
              </h2>
              <p className="text-xs text-zinc-500">
                Explora en vivo cómo se conectan los RAs, las UTs y los instrumentos de evaluación.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNext}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-800"
          >
            Continuar a UTs y Pesos →
          </button>
        </div>

        <TraceabilityVisualizer
          curriculum={curriculum}
          units={draft.units}
          assignments={draft.ceAssignments}
          validation={validation}
          onJumpToEditor={onGoToStep3}
          onJumpToUnits={onNext}
        />
      </div>
    </div>
  );
}
