"use client";

import { useEffect, useMemo, useState } from "react";
import { getCalendar, getCatalog, getCurriculumById } from "@/lib/catalog";
import { loadDraftFromStorage, saveDraftToStorage } from "@/lib/storage";
import type { CurriculumModule, PdDraft } from "@/lib/types";
import { createEmptyDraft, createPresetDraft, validateDraft } from "@/lib/validator";
import { Step1Start } from "@/components/Step1Start";
import { Step2Units } from "@/components/Step2Units";
import { Step3Traceability } from "@/components/Step3Traceability";
import { Step4Export } from "@/components/Step4Export";
import { ValidationBar } from "@/components/ValidationBar";
import { hasSeenOnboarding, OnboardingTour } from "@/components/OnboardingTour";

const STEPS = [
  { num: 1, label: "Módulo e inicio", desc: "Currículo, calendario y PD" },
  { num: 2, label: "UTs y pesos", desc: "Horas, pesos e instrumentos" },
  { num: 3, label: "Trazabilidad CEs", desc: "Asignación de RAs y CEs" },
  { num: 4, label: "Generar PD", desc: "LibreOffice, Word y Moodle" },
] as const;

export default function HomePage() {
  const baseCatalog = useMemo(() => getCatalog(), []);
  const [importedModules, setImportedModules] = useState<CurriculumModule[]>([]);
  const catalog = useMemo(
    () => [...baseCatalog, ...importedModules],
    [baseCatalog, importedModules]
  );
  const defaultCalendar = useMemo(() => getCalendar(), []);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [draft, setDraft] = useState<PdDraft>(() => createEmptyDraft(baseCatalog[0]));
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = loadDraftFromStorage();
    if (saved) setDraft(saved);
    if (!hasSeenOnboarding()) setShowOnboarding(true);
    try {
      const savedTheme = window.localStorage.getItem("gedoc3_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.classList.toggle("dark", savedTheme === "dark");
      } else {
        document.documentElement.classList.add("dark");
      }
    } catch {
      document.documentElement.classList.add("dark");
    }
  }, []);

  function handleToggleTheme() {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        window.localStorage.setItem("gedoc3_theme", next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  useEffect(() => {
    saveDraftToStorage(draft);
  }, [draft]);

  const calendar = draft.customCalendar || defaultCalendar;

  const curriculum: CurriculumModule = useMemo(() => {
    return (
      draft.customCurriculum ||
      catalog.find((m) => m.id === draft.moduleId) ||
      getCurriculumById(draft.moduleId) ||
      catalog[0]
    );
  }, [draft, catalog]);

  const validation = useMemo(
    () => validateDraft(draft, curriculum, calendar),
    [draft, curriculum, calendar]
  );

  return (
    <div className="min-h-screen pb-16">
      <OnboardingTour open={showOnboarding} theme={theme} onClose={() => setShowOnboarding(false)} />

      <ValidationBar
        validation={validation}
        moduleAcronym={curriculum.acronym}
        schoolYear={draft.schoolYear}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenTutorial={() => setShowOnboarding(true)}
      />

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start">
          {/* Barra lateral izquierda con los 4 pasos */}
          <aside className="lg:sticky lg:top-20">
            <nav
              aria-label="Pasos del asistente"
              className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#181B22]"
            >
              <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Pasos de elaboración
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
                {STEPS.map((s) => {
                  const active = step === s.num;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => setStep(s.num)}
                      className={`flex items-start gap-2.5 rounded-lg border px-2.5 py-2.5 text-left transition ${
                        active
                          ? "border-blue-600 bg-blue-600 text-white shadow-sm dark:border-blue-500/60 dark:bg-blue-600/20 dark:text-blue-200"
                          : "border-transparent bg-transparent text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-[#20242E] dark:hover:text-zinc-100"
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          active
                            ? "bg-white text-blue-700 dark:bg-blue-500 dark:text-white"
                            : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                        }`}
                      >
                        {s.num}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold leading-tight">
                          {s.label}
                        </span>
                        <span
                          className={`mt-0.5 hidden truncate text-[11px] lg:block ${
                            active
                              ? "text-blue-100 dark:text-blue-300/80"
                              : "text-zinc-500 dark:text-zinc-400"
                          }`}
                        >
                          {s.desc}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 hidden border-t border-zinc-100 pt-3 text-[11px] text-zinc-500 lg:block dark:border-zinc-800 dark:text-zinc-400">
                <div className="flex items-center justify-between px-2 py-1">
                  <span>Módulo activo</span>
                  <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {curriculum.acronym} ({curriculum.code})
                  </strong>
                </div>
                <div className="flex items-center justify-between px-2 py-1">
                  <span>Unidades (UTs)</span>
                  <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {draft.units.length}
                  </strong>
                </div>
                <div className="flex items-center justify-between px-2 py-1">
                  <span>Curso escolar</span>
                  <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {draft.schoolYear}
                  </strong>
                </div>
              </div>
            </nav>
          </aside>

          {/* Contenido del paso activo */}
          <section className="min-w-0">
        {step === 1 && (
          <Step1Start
            catalog={catalog}
            draft={draft}
            curriculum={curriculum}
            onSelectPreset={(id) => setDraft(createPresetDraft(id))}
            onStartFromScratch={(cur) => setDraft(createEmptyDraft(cur))}
            onAddImportedModules={(mods) => {
              setImportedModules((prev) => {
                const existingIds = new Set(prev.map((m) => m.id));
                return [...prev, ...mods.filter((m) => !existingIds.has(m.id))];
              });
              if (mods[0]) setDraft(createEmptyDraft(mods[0]));
            }}
            onApplyPreviousPd={({ units, ceAssignments }) =>
              setDraft((prev) => ({
                ...prev,
                units,
                ceAssignments: ceAssignments.length > 0 ? ceAssignments : prev.ceAssignments,
              }))
            }
            onLoadJsonDraft={(loaded) => setDraft(loaded)}
            onUpdateMeta={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
            onApplyCalendar={(customCalendar, schoolYear) =>
              setDraft((prev) => ({
                ...prev,
                customCalendar,
                schoolYear: schoolYear || prev.schoolYear,
              }))
            }
            onNext={() => setStep(2)}
          />
        )}

        {step === 2 && (
          <Step2Units
            units={draft.units}
            validation={validation}
            onChangeUnits={(units) => setDraft((prev) => ({ ...prev, units }))}
            onBack={() => setStep(1)}
            onNext={() => setStep(3)}
          />
        )}

        {step === 3 && (
          <Step3Traceability
            curriculum={curriculum}
            units={draft.units}
            assignments={draft.ceAssignments}
            validation={validation}
            onChangeAssignments={(ceAssignments) =>
              setDraft((prev) => ({ ...prev, ceAssignments }))
            }
            onGoToUnits={() => setStep(2)}
            onBack={() => setStep(2)}
            onNext={() => setStep(4)}
          />
        )}

        {step === 4 && (
          <Step4Export
            draft={draft}
            curriculum={curriculum}
            cycleModules={catalog.filter((m) => m.cycleShort === curriculum.cycleShort)}
            validation={validation}
            moduleAcronym={curriculum.acronym}
            onUpdateDraft={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
            onBack={() => setStep(3)}
          />
        )}
          </section>
        </div>
      </main>
    </div>
  );
}
