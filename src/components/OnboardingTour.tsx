"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  FileText,
  GraduationCap,
  Layers,
  Sparkles,
  X,
} from "lucide-react";

const STORAGE_KEY = "gedoc3_onboarding_seen_v1";

interface Props {
  open: boolean;
  theme?: "dark" | "light";
  onClose: () => void;
}

const SLIDES = [
  {
    badge: "Bienvenida",
    icon: Sparkles,
    title: "Bienvenido a GeDoc 3.0",
    subtitle: "Gestión Docente 3.0 · CIFP Los Gladiolos",
    body: "Crea tu Programación Didáctica oficial (PC.01-POC.02 F1) y genera automáticamente tu Aula Virtual en Moodle 4.5 en cuatro pasos, sin crear cuentas ni contraseñas.",
    tips: [
      "Todo se guarda automáticamente en tu navegador mientras trabajas.",
      "Puedes exportar tu borrador (.json) en cualquier momento para seguir otro día o compartirlo con tu departamento.",
    ],
  },
  {
    badge: "Paso 1 · Inicio",
    icon: CalendarDays,
    title: "Elige tu módulo y sube el calendario del curso",
    subtitle: "Currículo oficial del BOE + tu calendario escolar",
    body: "Selecciona Familia, Ciclo y Módulo para cargar al instante todos sus RAs, Criterios de Evaluación, Contenidos Básicos y Líneas de Actuación oficiales.",
    tips: [
      "Sube el PDF del calendario escolar del curso para actualizar automáticamente las fechas de evaluaciones, FEOE/DUAL y pérdidas de evaluación continua.",
      "¿Tienes la PD del curso pasado? Súbela en PDF o .docx para reutilizar tus UTs y pesos.",
    ],
  },
  {
    badge: "Pasos 2 y 3 · Diseño",
    icon: Layers,
    title: "Ajusta UTs, pruebas y trazabilidad 100%",
    subtitle: "Validación automática en tiempo real",
    body: "La barra superior vigila por ti que los pesos sumen exactamente 100% y que todos los Criterios de Evaluación (CEs) queden asignados sin huérfanos ni duplicados.",
    tips: [
      "Personaliza las pruebas de evaluación por UT o aplica un preset en un clic.",
      "Marca si tu módulo tiene formación DUAL (FEOE) y asigna los CEs en empresa.",
    ],
  },
  {
    badge: "Paso 4 · Exportación",
    icon: GraduationCap,
    title: "Descarga tu PD oficial y tu Aula Moodle",
    subtitle: "LibreOffice (.odt), Word (.docx) y Moodle (.mbz)",
    body: "Con un clic obtienes tu programación maquetada con los tres logos oficiales del centro y, además, una copia de seguridad lista para restaurar en el CAMPUS.",
    tips: [
      "El archivo .odt abre directo en LibreOffice Writer con tipografía Arial y tablas oficiales.",
      "El archivo .mbz crea en Moodle 4.5 las secciones por UT, tareas, cuestionarios y el libro de calificaciones ponderado.",
    ],
  },
] as const;

export function hasSeenOnboarding(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markOnboardingSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // ignore storage errors
  }
}

export function OnboardingTour({ open, theme = "dark", onClose }: Props) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        markOnboardingSeen();
        onClose();
      } else if (e.key === "ArrowRight") {
        setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setIndex((i) => Math.max(0, i - 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const slide = SLIDES[index];
  const Icon = slide.icon;
  const isFirst = index === 0;
  const isLast = index === SLIDES.length - 1;

  function handleFinish() {
    markOnboardingSeen();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#181B22] dark:shadow-black/60">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <img
              src={theme === "dark" ? "/logo-gladiolos-dark.png" : "/logo-gladiolos.jpg"}
              alt="CIFP Los Gladiolos"
              className="h-7 w-auto object-contain"
            />
            <span className="h-5 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden="true" />
            <span className="inline-flex h-6 items-center justify-center rounded bg-zinc-900 px-1.5 text-[11px] font-semibold text-white dark:border dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
              GD3
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
              {slide.badge}
            </span>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            aria-label="Cerrar tutorial"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:border dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400">
            <Icon className="h-5 w-5" />
          </div>
          <h2 id="onboarding-title" className="mt-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {slide.title}
          </h2>
          <p className="mt-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">{slide.subtitle}</p>
          <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{slide.body}</p>

          <ul className="mt-4 space-y-2 rounded-xl border border-zinc-100 bg-zinc-50 p-3.5 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-[#12151C] dark:text-zinc-300">
            {slide.tips.map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-100 bg-zinc-50/70 px-6 py-4 dark:border-zinc-800 dark:bg-[#14171E]">
          <div className="flex items-center gap-1.5" aria-label={`Paso ${index + 1} de ${SLIDES.length}`}>
            {SLIDES.map((s, i) => (
              <button
                key={s.badge}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Ir al paso ${i + 1}`}
                className={`h-2 rounded-full transition-all ${
                  i === index
                    ? "w-6 bg-blue-600 dark:bg-blue-500"
                    : "w-2 bg-zinc-300 hover:bg-zinc-400 dark:bg-zinc-700 dark:hover:bg-zinc-600"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!isFirst ? (
              <button
                type="button"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#1C202A] dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Anterior
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                Saltar
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setIndex((i) => Math.min(SLIDES.length - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                Siguiente
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                <FileText className="h-3.5 w-3.5" />
                Empezar ahora
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
