import type {
  CalendarConfig,
  CenterDefaults,
  CurriculumModule,
  PdDraft,
  PdSectionMeta,
  PdTemplateFile,
  ValidationResult,
} from "./types";

export const PD_SECTIONS: PdSectionMeta[] = [
  {
    number: 1,
    shortTitle: "Competencias",
    title: "1. Unidad de competencia y competencias asociadas al módulo",
    scope: "module",
    description: "Unidad de competencia y competencias profesionales, personales y sociales del título.",
  },
  {
    number: 2,
    shortTitle: "Objetivos",
    title: "2. Objetivos del módulo",
    scope: "module",
    description: "Objetivos generales del ciclo vinculados al módulo y Anexo I.",
  },
  {
    number: 3,
    shortTitle: "RAs, CEs y contenidos",
    title: "3. Resultados de aprendizaje, criterios de evaluación y contenidos",
    scope: "module",
    description: "Observaciones curriculares junto a los RAs, CEs y contenidos básicos oficiales.",
  },
  {
    number: 4,
    shortTitle: "Adaptaciones acceso",
    title: "4. Adaptaciones de acceso al currículo",
    scope: "generic",
    description: "Criterios generales de centro y coordinación para adaptaciones de acceso.",
  },
  {
    number: 5,
    shortTitle: "Metodología",
    title: "5. Metodología didáctica a aplicar",
    scope: "generic",
    description: "Enfoque metodológico de aula-taller y supuestos extraordinarios (5.1).",
  },
  {
    number: 6,
    shortTitle: "Evaluación y DUAL",
    title: "6. Procedimientos e instrumentos de evaluación y acceso DUAL",
    scope: "generic",
    description: "Criterios de calificación, acceso FEOE/DUAL (6.1), recuperación (6.2) y pérdida eval. continua (6.3).",
  },
  {
    number: 7,
    shortTitle: "Valoración de la PD",
    title: "7. Procedimientos para valorar el desarrollo de la PD",
    scope: "generic",
    description: "Seguimiento trimestral e indicadores de satisfacción del alumnado.",
  },
  {
    number: 8,
    shortTitle: "Secuenciación UTs",
    title: "8. Secuenciación de Unidades de Trabajo por Evaluación",
    scope: "module",
    description: "Nota introductoria sobre la distribución temporal por evaluaciones y calendario FEOE.",
  },
  {
    number: 9,
    shortTitle: "Extraescolares",
    title: "9. Actividades extraescolares",
    scope: "module",
    description: "Previsión por trimestres y observaciones de salidas/visitas.",
  },
  {
    number: 10,
    shortTitle: "Complementarias",
    title: "10. Actividades complementarias",
    scope: "module",
    description: "Previsión por trimestres y notas de actividades complementarias.",
  },
  {
    number: 11,
    shortTitle: "Unidades de Trabajo",
    title: "11. Unidades de Trabajo del módulo",
    scope: "module",
    description: "Aclaraciones generales previas a las fichas completas y tablas de pesos RA × UT.",
  },
  {
    number: 12,
    shortTitle: "Educación en Valores",
    title: "12. Tratamiento transversal de la Educación en Valores",
    scope: "generic",
    description: "Enfoque transversal del centro que acompaña a la tabla oficial con logotipos.",
  },
  {
    number: 13,
    shortTitle: "Planes y Redes",
    title: "13. Concreción de los planes, redes y proyectos del centro",
    scope: "generic",
    description: "Concreción departamental que acompaña a la tabla de Ejes RED InnovAS.",
  },
  {
    number: 14,
    shortTitle: "Recursos y bibliografía",
    title: "14. Materiales, recursos didácticos y referencias bibliográficas",
    scope: "module",
    description: "Espacios, equipamiento, TIC y referencias bibliográficas / editoriales.",
  },
];

export const GENERIC_SECTION_NUMBERS = new Set(
  PD_SECTIONS.filter((s) => s.scope === "generic").map((s) => s.number)
);

function fillPlaceholders(template: string, map: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(map)) {
    out = out.replaceAll(`{{${k}}}`, v);
  }
  return out;
}

export function buildPlaceholderMap(
  draft: PdDraft,
  calendar: CalendarConfig
): Record<string, string> {
  const levelCal = calendar.levels[draft.level];
  const feoeEnd = levelCal.feoeRange.split("-").slice(-1)[0]?.trim() || levelCal.feoeRange;
  return {
    KEY_EVAL: draft.keyModulesEval,
    KEY_MODULES: draft.keyModules || "los módulos procedimentales llave del ciclo",
    PRL_UNIT: draft.prlUnitLabel || "PRL / RA8",
    LOSS_WEEK: levelCal.lossContinuousEvalWeek,
    FEOE_END: feoeEnd,
  };
}

export function getDefaultSectionText(
  sectionNumber: number,
  draft: PdDraft,
  curriculum: CurriculumModule,
  calendar: CalendarConfig,
  center: CenterDefaults,
  validation: ValidationResult
): string {
  const ph = buildPlaceholderMap(draft, calendar);
  const levelCal = calendar.levels[draft.level];

  switch (sectionNumber) {
    case 1:
      return [
        curriculum.competenceUnit || "",
        "A este módulo se le asocian las siguientes competencias:",
        ...curriculum.competencies,
      ]
        .filter(Boolean)
        .join("\n\n");
    case 2:
      return curriculum.objectives.join("\n\n");
    case 3:
      return `El módulo profesional «${curriculum.name}» (${curriculum.acronym}, código MEC ${curriculum.code}) se estructura en ${curriculum.ras.length} Resultados de Aprendizaje y ${validation.totalCes} Criterios de Evaluación oficiales del currículo.`;
    case 4:
      return center.adaptationsText.join("\n\n");
    case 5:
      return [
        ...center.methodologyText,
        "5.1 Modificaciones en casos extraordinarios",
        ...center.extraordinaryText,
      ].join("\n\n");
    case 6: {
      const instLines = Object.entries(validation.instrumentTotals).map(
        ([label, pct]) => `• ${label}: ${pct}% de la nota final.`
      );
      return [
        "Con el fin de asignar al alumnado la calificación final se tendrá en cuenta:",
        ...instLines,
        "6.1 Condiciones de acceso a la Formación FEOE/DUAL",
        `• ${fillPlaceholders(center.dualAccessTemplate.academicCriteria, ph)}`,
        `• ${fillPlaceholders(center.dualAccessTemplate.objectiveCriteria, ph)}`,
        fillPlaceholders(center.dualAccessTemplate.absencesText, ph),
        `• ${fillPlaceholders(center.dualAccessTemplate.keyModulesCondition, ph)}`,
        `• ${fillPlaceholders(center.dualAccessTemplate.lossEvalCondition, ph)}`,
        `• ${fillPlaceholders(center.dualAccessTemplate.accidentCondition, ph)}`,
        center.dualAccessTemplate.clarificationNote,
        "6.2 Medidas de recuperación",
        ...center.recoveryText.map((t) => `• ${t}`),
        "6.3 Alumnado con pérdida de evaluación continua",
        ...center.lossContinuousEvalText.map((t) => fillPlaceholders(t, ph)),
      ].join("\n\n");
    }
    case 7:
      return center.pdEvaluationText.join("\n\n");
    case 8:
      return `La distribución temporal abarca ${draft.units.length} Unidades de Trabajo (${validation.totalCenterHours} h en centro y ${validation.totalDualHours} h en FEOE/DUAL). Periodo FEOE de ${levelCal.label}: ${levelCal.feoeRange} (${levelCal.feoeDays} días).`;
    case 9:
      return "Se proponen las siguientes actividades extraescolares vinculadas con el entorno profesional del módulo (detalladas por trimestre en la tabla adjunta).";
    case 10:
      return "Las actividades complementarias programadas refuerzan el logro de los RAs prácticos durante el horario lectivo.";
    case 11:
      return `A continuación se desarrollan las fichas de las ${draft.units.length} Unidades de Trabajo del módulo junto con el cuadro resumen de trazabilidad RA/CE y la tabla ponderada de pesos (100 %).`;
    case 12:
      return "Desde este módulo profesional se trabaja de forma transversal la educación en valores del CIFP Los Gladiolos en coordinación con el equipo educativo.";
    case 13:
      return "El módulo participa en los Ejes Temáticos de la Red Canaria-InnovAS impulsados por el centro según la tabla de concreción adjunta.";
    case 14:
      return "Referencias bibliográficas y recursos web complementarios:\n• Normativa oficial del título y currículo autonómico.\n• Recursos y materiales digitales publicados en el aula virtual CAMPUS del CIFP Los Gladiolos.";
    default:
      return "";
  }
}

export function getEffectiveSectionText(
  sectionNumber: number,
  draft: PdDraft,
  curriculum: CurriculumModule,
  calendar: CalendarConfig,
  center: CenterDefaults,
  validation: ValidationResult
): string {
  const override = draft.sectionOverrides?.[sectionNumber];
  if (typeof override === "string" && override.trim().length > 0) {
    return override;
  }
  return getDefaultSectionText(sectionNumber, draft, curriculum, calendar, center, validation);
}

/**
 * Splits free-form section text into clean paragraphs and flags obvious sub-headings (e.g. "5.1 ...", "6.2 ...").
 */
export function parseSectionParagraphs(raw: string): { text: string; isSubheading: boolean }[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text) => ({
      text,
      isSubheading: /^\d+\.\d+\s+/.test(text),
    }));
}

export function buildGenericTemplate(draft: PdDraft, name: string): PdTemplateFile {
  const genericOverrides: Record<number, string> = {};
  for (const num of GENERIC_SECTION_NUMBERS) {
    const val = draft.sectionOverrides?.[num];
    if (typeof val === "string" && val.trim().length > 0) {
      genericOverrides[num] = val;
    }
  }
  return {
    kind: "gedoc3-template",
    version: 1,
    name: name.trim() || `Plantilla GeDoc 3.0 (${draft.schoolYear})`,
    createdAt: new Date().toISOString(),
    genericOverrides,
    spaces: draft.spaces,
    materials: draft.materials,
    itEquipment: draft.itEquipment,
  };
}

export function parseGenericTemplateJson(
  raw: string
): { ok: true; template: PdTemplateFile } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<PdTemplateFile>;
    if (!parsed || parsed.kind !== "gedoc3-template" || typeof parsed.genericOverrides !== "object") {
      return { ok: false, error: "El archivo no es una plantilla válida de GeDoc 3.0." };
    }
    return {
      ok: true,
      template: {
        kind: "gedoc3-template",
        version: 1,
        name: typeof parsed.name === "string" ? parsed.name : "Plantilla importada",
        createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : new Date().toISOString(),
        genericOverrides: parsed.genericOverrides || {},
        spaces: Array.isArray(parsed.spaces) ? parsed.spaces : undefined,
        materials: Array.isArray(parsed.materials) ? parsed.materials : undefined,
        itEquipment: Array.isArray(parsed.itEquipment) ? parsed.itEquipment : undefined,
      },
    };
  } catch {
    return { ok: false, error: "No se pudo leer el archivo JSON de plantilla." };
  }
}
