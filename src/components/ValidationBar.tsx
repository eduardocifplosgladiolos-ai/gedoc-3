"use client";

import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  HelpCircle,
  Layers,
  Moon,
  Scale,
  Sun,
} from "lucide-react";
import type { UsageStats } from "@/lib/usage-stats";
import type { ValidationResult } from "@/lib/types";

interface Props {
  validation: ValidationResult;
  moduleAcronym: string;
  schoolYear: string;
  usageStats?: UsageStats | null;
  theme?: "dark" | "light";
  onToggleTheme?: () => void;
  onOpenTutorial?: () => void;
}

export function ValidationBar({
  validation,
  moduleAcronym,
  schoolYear,
  usageStats,
  theme = "dark",
  onToggleTheme,
  onOpenTutorial,
}: Props) {
  const weightOk = validation.totalWeight === 100 && validation.unitMismatches.length === 0;
  const cesOk =
    validation.orphanCes.length === 0 &&
    validation.duplicateCes.length === 0 &&
    validation.totalCes > 0;

  return (
    <div className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur transition-colors dark:border-zinc-800/90 dark:bg-[#14171E]/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <img
            src={theme === "dark" ? "/logo-gladiolos-dark.png" : "/logo-gladiolos.jpg"}
            alt="CIFP Los Gladiolos"
            className="h-8 w-auto shrink-0 object-contain"
          />
          <span className="hidden h-7 w-px bg-zinc-200 sm:inline-block dark:bg-zinc-800" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 items-center justify-center rounded-md bg-zinc-900 px-1.5 text-[11px] font-semibold tracking-tight text-white dark:border dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
              GD3
            </span>
            <div>
              <p className="text-sm font-semibold leading-tight text-zinc-900 dark:text-zinc-100">
                GeDoc 3.0 · {moduleAcronym} · {schoolYear}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Gestión Docente 3.0 · <span className="font-medium text-amber-700/90 dark:text-amber-300/90">Tarja 3.0</span> · PC.01-POC.02 F1
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
              weightOk
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-950/60 dark:text-red-300"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            Peso: {validation.totalWeight}%
            <span className="text-[11px] opacity-80">
              ({validation.centerWeight} centro / {validation.dualWeight} DUAL)
            </span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
              cesOk
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/60 dark:text-amber-300"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            CEs: {validation.coveredCes}/{validation.totalCes}
            {validation.duplicateCes.length > 0 && ` · ${validation.duplicateCes.length} dup.`}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-zinc-700 dark:border-zinc-700/80 dark:bg-[#1C202A] dark:text-zinc-300">
            <Clock className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            {validation.totalCenterHours}h centro
            {validation.totalDualHours > 0 && ` + ${validation.totalDualHours}h DUAL`}
          </span>

          {validation.isValid ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-white dark:border dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Lista para exportar
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-amber-900 dark:border dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              {validation.errors.length} aviso{validation.errors.length === 1 ? "" : "s"}
            </span>
          )}

          {usageStats && (
            <span
              title={`Contador anónimo (sin datos personales): ${usageStats.visits} visitas · ${usageStats.odt} .odt · ${usageStats.docx} .docx · ${usageStats.mbz} Moodle .mbz`}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-zinc-700 tabular-nums dark:border-zinc-700/80 dark:bg-[#1C202A] dark:text-zinc-300"
            >
              <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                <strong className="text-zinc-900 dark:text-zinc-100">{usageStats.visits}</strong>{" "}
                visitas
              </span>
              <span className="opacity-40">·</span>
              <span>
                <strong className="text-emerald-700 dark:text-emerald-300">
                  {usageStats.odt + usageStats.docx + usageStats.mbz}
                </strong>{" "}
                gen.
              </span>
            </span>
          )}

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
              aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700/80 dark:bg-[#1C202A] dark:text-zinc-300 dark:hover:border-blue-500/50 dark:hover:bg-blue-950/50 dark:hover:text-blue-200"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          )}

          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              title="Ver guía rápida de uso"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-zinc-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 dark:border-zinc-700/80 dark:bg-[#1C202A] dark:text-zinc-300 dark:hover:border-blue-500/50 dark:hover:bg-blue-950/50 dark:hover:text-blue-200"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tutorial</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
