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
  { num: 1, label: "Módulo e inicio" },
  { num: 2, label: "UTs y pesos" },
  { num: 3, label: "Trazabilidad CEs" },
  { num: 4, label: "Generar PD" },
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

  useEffect(() => {
    const saved = loadDraftFromStorage();
    if (saved) setDraft(saved);
    if (!hasSeenOnboarding()) setShowOnboarding(true);
  }, []);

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
      <OnboardingTour open={showOnboarding} onClose={() => setShowOnboarding(false)} />

      <ValidationBar
        validation={validation}
        moduleAcronym={curriculum.acronym}
        schoolYear={draft.schoolYear}
        onOpenTutorial={() => setShowOnboarding(true)}
      />

      <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
        {/* Stepper minimalista */}
        <nav aria-label="Pasos del asistente" className="mb-6 flex flex-wrap gap-2">
          {STEPS.map((s) => {
            const active = step === s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span
                  className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                    active ? "bg-white text-zinc-900" : "bg-zinc-100 text-zinc-600"
                  }`}
                >
                  {s.num}
                </span>
                {s.label}
              </button>
            );
          })}
        </nav>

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
      </main>
    </div>
  );
}
