"use client";

import { AlertTriangle, CheckCircle2, Clock, HelpCircle, Layers, Scale } from "lucide-react";
import type { ValidationResult } from "@/lib/types";

interface Props {
  validation: ValidationResult;
  moduleAcronym: string;
  schoolYear: string;
  onOpenTutorial?: () => void;
}

export function ValidationBar({ validation, moduleAcronym, schoolYear, onOpenTutorial }: Props) {
  const weightOk = validation.totalWeight === 100 && validation.unitMismatches.length === 0;
  const cesOk =
    validation.orphanCes.length === 0 &&
    validation.duplicateCes.length === 0 &&
    validation.totalCes > 0;

  return (
    <div className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <img
            src="/logo-gladiolos.jpg"
            alt="CIFP Los Gladiolos"
            className="h-9 w-auto shrink-0 object-contain"
          />
          <span className="hidden h-7 w-px bg-zinc-200 sm:inline-block" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 items-center justify-center rounded-md bg-zinc-900 px-1.5 text-[11px] font-semibold tracking-tight text-white">
              GD3
            </span>
            <div>
              <p className="text-sm font-semibold leading-tight text-zinc-900">
                GeDoc 3.0 · {moduleAcronym} · {schoolYear}
              </p>
              <p className="text-xs text-zinc-500">Gestión Docente 3.0 · PC.01-POC.02 F1</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
              weightOk
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            Peso: {validation.totalWeight}%
            <span className="text-[11px] opacity-75">
              ({validation.centerWeight} centro / {validation.dualWeight} DUAL)
            </span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
              cesOk
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            CEs: {validation.coveredCes}/{validation.totalCes}
            {validation.duplicateCes.length > 0 && ` · ${validation.duplicateCes.length} dup.`}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-zinc-700">
            <Clock className="h-3.5 w-3.5" />
            {validation.totalCenterHours} h centro
            {validation.totalDualHours > 0 ? ` + ${validation.totalDualHours} h DUAL` : ""}
          </span>

          {validation.isValid ? (
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Lista
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
              {validation.errors.length} ajuste(s)
            </span>
          )}
          {onOpenTutorial && (
            <button
              type="button"
              onClick={onOpenTutorial}
              title="Ver guía rápida de uso"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-zinc-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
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
