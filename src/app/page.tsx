"use client";

import { useEffect, useMemo, useState } from "react";
import { getCalendar, getCatalog, getCenterDefaults, getCurriculumById } from "@/lib/catalog";
import { loadDraftFromStorage, saveDraftToStorage } from "@/lib/storage";
import { PD_SECTIONS } from "@/lib/pd-sections";
import type { UsageStats } from "@/lib/usage-stats";
import type { CurriculumModule, PdDraft } from "@/lib/types";
import { createEmptyDraft, createPresetDraft, validateDraft } from "@/lib/validator";
import { Step1Start } from "@/components/Step1Start";
import { Step2Units } from "@/components/Step2Units";
import { Step3Traceability } from "@/components/Step3Traceability";
import { Step4Export } from "@/components/Step4Export";
import { SectionEditor } from "@/components/SectionEditor";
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
  const centerDefaults = useMemo(() => getCenterDefaults(), []);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [activeSection, setActiveSection] = useState<number | null>(null);
  const [draft, setDraft] = useState<PdDraft>(() => createEmptyDraft(baseCatalog[0]));
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [usageStats, setUsageStats] = useState<UsageStats | null>(null);

  async function refreshStats() {
    try {
      const res = await fetch("/api/stats", { cache: "no-store" });
      const data = (await res.json()) as { ok?: boolean; stats?: UsageStats };
      if (data.ok && data.stats) setUsageStats(data.stats);
    } catch {
      // ignore network error
    }
  }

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

    // Count 1 anonymous visit per browser session
    (async () => {
      try {
        const alreadyCounted = window.sessionStorage.getItem("gedoc3_visit_counted") === "1";
        const res = alreadyCounted
          ? await fetch("/api/stats", { cache: "no-store" })
          : await fetch("/api/stats", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ event: "visit" }),
            });
        const data = (await res.json()) as { ok?: boolean; stats?: UsageStats };
        if (data.ok && data.stats) {
          setUsageStats(data.stats);
          if (!alreadyCounted) window.sessionStorage.setItem("gedoc3_visit_counted", "1");
        }
      } catch {
        // ignore network errors
      }
    })();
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
        usageStats={usageStats}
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
              className="rounded-xl border border-zinc-200 bg-white p-3 lg:max-h-[calc(100vh-5.75rem)] lg:overflow-y-auto dark:border-zinc-800 dark:bg-[#181B22]"
            >
              <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Pasos de elaboración
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1">
                {STEPS.map((s) => {
                  const active = activeSection === null && step === s.num;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        setActiveSection(null);
                        setStep(s.num);
                      }}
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

              {/* Lista de apartados editable (Genéricos vs Específicos) */}
              <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Editor de apartados (1–14)
                </p>

                <p className="px-2.5 pt-1 pb-1 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                  Genéricos (Plantilla)
                </p>
                <div className="space-y-0.5">
                  {PD_SECTIONS.filter((s) => s.scope === "generic").map((s) => {
                    const isSel = activeSection === s.number;
                    const edited = Boolean(draft.sectionOverrides?.[s.number]?.trim());
                    return (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => {
                          setActiveSection(s.number);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[11px] transition ${
                          isSel
                            ? "bg-violet-600 font-semibold text-white dark:bg-violet-600/25 dark:text-violet-200"
                            : "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-[#20242E]"
                        }`}
                      >
                        <span className="truncate">
                          {s.number}. {s.shortTitle}
                        </span>
                        {edited && (
                          <span
                            title="Editado"
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              isSel ? "bg-white dark:bg-violet-300" : "bg-emerald-500"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <p className="px-2.5 pt-2.5 pb-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                  Específicos ({curriculum.acronym})
                </p>
                <div className="space-y-0.5">
                  {PD_SECTIONS.filter((s) => s.scope === "module").map((s) => {
                    const isSel = activeSection === s.number;
                    const edited = Boolean(draft.sectionOverrides?.[s.number]?.trim());
                    return (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => {
                          setActiveSection(s.number);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[11px] transition ${
                          isSel
                            ? "bg-blue-600 font-semibold text-white dark:bg-blue-600/25 dark:text-blue-200"
                            : "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-[#20242E]"
                        }`}
                      >
                        <span className="truncate">
                          {s.number}. {s.shortTitle}
                        </span>
                        {edited && (
                          <span
                            title="Editado"
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              isSel ? "bg-white dark:bg-blue-300" : "bg-emerald-500"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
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

          {/* Contenido del paso activo o editor de apartado */}
          <section className="min-w-0">
        {activeSection !== null ? (
          <SectionEditor
            sectionNumber={activeSection}
            draft={draft}
            curriculum={curriculum}
            calendar={calendar}
            center={centerDefaults}
            validation={validation}
            onSelectSection={(n) => setActiveSection(n)}
            onUpdateDraft={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
            onGoToExport={() => {
              setActiveSection(null);
              setStep(4);
            }}
          />
        ) : (
        <>
        {step === 1 && (
          <Step1Start
            catalog={catalog}
            draft={draft}
            curriculum={curriculum}
            validation={validation}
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
            onGoToStep3={() => setStep(3)}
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
            onExportSuccess={refreshStats}
            onBack={() => setStep(3)}
          />
        )}
        </>
        )}
          </section>
        </div>
      </main>
    </div>
  );
}
