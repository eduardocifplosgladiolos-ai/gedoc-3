import fs from "fs";
import path from "path";
import JSZip from "jszip";
import type {
  CalendarConfig,
  CenterDefaults,
  CurriculumModule,
  PdDraft,
} from "../types";
import { validateDraft } from "../validator";
import { loadSection12And13Logos } from "../pd-logos";
import { parseSectionParagraphs } from "../pd-sections";
import {
  bulletXml,
  inlineImageRunXml,
  pXml,
  tableXml,
  tocHyperlinkRunXml,
  tocPageRefXml,
  type CellDef,
} from "./xml-helpers";

function fillPlaceholders(template: string, map: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(map)) {
    out = out.replaceAll(`{{${k}}}`, v);
  }
  return out;
}

export async function generatePdDocx(
  draft: PdDraft,
  curriculum: CurriculumModule,
  calendar: CalendarConfig,
  center: CenterDefaults
): Promise<Buffer> {
  const tplPath = path.join(process.cwd(), "templates", "PC01-POC02-F1-base.docx");
  const tplBuffer = fs.readFileSync(tplPath);
  const zip = await JSZip.loadAsync(tplBuffer);

  const origDocXml = await zip.file("word/document.xml")!.async("string");
  const bodyOpenMatch = origDocXml.match(/^([\s\S]*?<w:body>)/);
  const sectPrMatch = origDocXml.match(/(<w:sectPr[\s\S]*?<\/w:sectPr>)\s*<\/w:body>[\s\S]*$/);

  if (!bodyOpenMatch || !sectPrMatch) {
    throw new Error("Plantilla base PC01-POC02-F1-base.docx inválida.");
  }

  const prefix = bodyOpenMatch[1];
  const sectPr = sectPrMatch[1];
  const suffix = `</w:body></w:document>`;

  const validation = validateDraft(draft, curriculum, calendar);
  const levelCal = calendar.levels[draft.level];
  const feoeEnd = levelCal.feoeRange.split("-").slice(-1)[0]?.trim() || levelCal.feoeRange;

  const ph: Record<string, string> = {
    KEY_EVAL: draft.keyModulesEval,
    KEY_MODULES: draft.keyModules || "los módulos procedimentales llave del ciclo",
    PRL_UNIT: draft.prlUnitLabel || "PRL / RA8",
    LOSS_WEEK: levelCal.lossContinuousEvalWeek,
    FEOE_END: feoeEnd,
  };

  const parts: string[] = [];

  const pushOverrideLines = (num: number): boolean => {
    const raw = draft.sectionOverrides?.[num];
    if (typeof raw !== "string" || raw.trim().length === 0) return false;
    for (const p of parseSectionParagraphs(raw)) {
      parts.push(
        pXml(p.text, {
          bold: p.isSubheading,
          sizePt: p.isSubheading ? 10 : 9.5,
          align: p.isSubheading ? "left" : "both",
          keepWithNext: p.isSubheading,
          spaceBefore: p.isSubheading ? 100 : 40,
        })
      );
    }
    return true;
  };

  // ---- PORTADA (Pág. 1) ----
  parts.push(pXml("", { spaceBefore: 1600, spaceAfter: 200 }));
  parts.push(pXml(curriculum.name.toUpperCase(), { bold: true, sizePt: 18, align: "center", spaceAfter: 160 }));
  parts.push(pXml(`(${curriculum.acronym})`, { bold: true, sizePt: 16, align: "center", spaceAfter: 160 }));
  parts.push(pXml(`Código MEC ${curriculum.code}`, { bold: true, sizePt: 14, align: "center", spaceAfter: 200 }));
  parts.push(pXml(draft.schoolYear, { bold: true, sizePt: 15, align: "center", spaceAfter: 360 }));
  parts.push(pXml(curriculum.cycle, { bold: true, sizePt: 12, align: "center", spaceAfter: 160 }));
  parts.push(pXml(center.centerName, { bold: true, sizePt: 12, align: "center", spaceAfter: 240 }));
  if (curriculum.competenceUnit) {
    parts.push(pXml(curriculum.competenceUnit, { italic: true, sizePt: 10, align: "center", spaceBefore: 240 }));
  }

  // ---- ÍNDICE DE APARTADOS (Pág. 2) ----
  parts.push(pXml("ÍNDICE DE APARTADOS", { bold: true, sizePt: 12, align: "center", pageBreakBefore: true, spaceAfter: 140 }));
  const tocTitles = [
    "Unidad de competencia del módulo y competencias profesionales, personales y sociales",
    "Objetivos del módulo",
    "Resultados de aprendizaje, criterios de evaluación y contenidos del currículo",
    "Adaptaciones de acceso al currículo",
    "Metodología didáctica a aplicar",
    "Procedimientos e instrumentos de evaluación",
    "Procedimientos para valorar el desarrollo de la Programación didáctica",
    "Secuenciación de Unidades de Trabajo por Evaluación",
    "Actividades extraescolares",
    "Actividades complementarias",
    "Unidades de Trabajo del módulo",
    "Tratamiento transversal de la Educación en Valores",
    "Concreción de los planes, redes y proyectos del centro",
    "Materiales, recursos didácticos y/o referencias bibliográficas",
  ];
  const tocRows: CellDef[][] = [
    [
      { lines: ["Nº"], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["Índice"], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["Pág."], bold: true, align: "center", shading: "E2E8F0" },
    ],
    ...tocTitles.map((t, i) => [
      { lines: [String(i + 1)], bold: true, align: "center" as const },
      {
        lines: [t],
        rawInnerXmlLines: [tocHyperlinkRunXml(t, `sec_${i + 1}`, true, 9)],
        bold: true,
      },
      {
        lines: [String(i + 3)],
        rawInnerXmlLines: [tocPageRefXml(`sec_${i + 1}`, String(i + 3), 9)],
        bold: true,
        align: "center" as const,
      },
    ]),
  ];
  parts.push(tableXml(tocRows, [900, 7460, 1000]));

  // ---- APARTADO 1 ----
  parts.push(pXml("1. Unidad de competencia del módulo y competencias profesionales, personales y sociales asociadas al módulo", { bold: true, sizePt: 11, pageBreakBefore: true, keepWithNext: true, spaceAfter: 100, outlineLevel: 0, bookmarkId: 1, bookmarkName: "sec_1" }));
  if (!pushOverrideLines(1)) {
    if (curriculum.competenceUnit) parts.push(pXml(curriculum.competenceUnit, { bold: true, sizePt: 10, align: "both" }));
    parts.push(pXml("A este módulo se le asocian las siguientes competencias:", { sizePt: 10, align: "both" }));
    for (const c of curriculum.competencies) parts.push(pXml(c, { sizePt: 9.5, align: "both", spaceAfter: 40 }));
  }

  // ---- APARTADO 2 ----
  parts.push(pXml("2. Objetivos del módulo", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, spaceAfter: 80, outlineLevel: 0, bookmarkId: 2, bookmarkName: "sec_2" }));
  if (!pushOverrideLines(2)) {
    for (const o of curriculum.objectives) parts.push(pXml(o, { sizePt: 9.5, align: "both", spaceAfter: 40 }));
  }

  if (curriculum.competencies.length > 0 || curriculum.objectives.length > 0) {
    parts.push(pXml("Anexo I: Relación de Competencias y Objetivos asociados al módulo", { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 100 }));
    const utRange =
      draft.units.length > 0
        ? `UT ${Math.min(...draft.units.map((u) => u.number))}–UT ${Math.max(...draft.units.map((u) => u.number))}`
        : "—";
    const maxLen = Math.max(curriculum.competencies.length, curriculum.objectives.length);
    const relRows: CellDef[][] = [
      [
        { lines: ["Competencia"], bold: true, align: "center", shading: "E2E8F0" },
        { lines: ["Unidades de Trabajo"], bold: true, align: "center", shading: "E2E8F0" },
        { lines: ["Objetivo general"], bold: true, align: "center", shading: "E2E8F0" },
        { lines: ["Unidades de Trabajo"], bold: true, align: "center", shading: "E2E8F0" },
      ],
    ];
    for (let i = 0; i < maxLen; i++) {
      const c = curriculum.competencies[i] || "";
      const o = curriculum.objectives[i] || "";
      const cLet = c.match(/^([a-zñ]\))/i)?.[1] || "";
      const oLet = o.match(/^([a-zñ]\))/i)?.[1] || "";
      relRows.push([
        { lines: [cLet], bold: true, align: "center" },
        { lines: [c ? utRange : ""], align: "center" },
        { lines: [oLet], bold: true, align: "center" },
        { lines: [o ? utRange : ""], align: "center" },
      ]);
    }
    parts.push(tableXml(relRows, [1400, 3280, 1400, 3280]));
  }

  // ---- APARTADO 3 ----
  parts.push(pXml("3. Resultados de aprendizaje, criterios de evaluación y contenidos del currículo", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, spaceAfter: 80, outlineLevel: 0, bookmarkId: 3, bookmarkName: "sec_3" }));
  pushOverrideLines(3);
  for (const ra of curriculum.ras) {
    parts.push(pXml(`${ra.number}. ${ra.title}`, { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 100 }));
    parts.push(pXml("Criterios de evaluación:", { italic: true, sizePt: 9.5, spaceAfter: 30 }));
    for (const ce of ra.ces) {
      parts.push(pXml(`${ce.letter}) ${ce.text}`, { sizePt: 9.5, align: "both", spaceBefore: 10, spaceAfter: 25 }));
    }
  }
  if (curriculum.basicContents.length > 0) {
    parts.push(pXml("Contenidos básicos:", { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 120 }));
    for (const blk of curriculum.basicContents) {
      parts.push(pXml(`${blk.block}:`, { bold: true, sizePt: 9.5, spaceBefore: 60 }));
      for (const item of blk.items) parts.push(bulletXml(item, 9.5));
    }
  }

  // ---- APARTADO 4 ----
  parts.push(pXml("4. Adaptaciones de acceso al currículo", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, outlineLevel: 0, bookmarkId: 4, bookmarkName: "sec_4" }));
  if (!pushOverrideLines(4)) {
    for (const t of center.adaptationsText) parts.push(pXml(t, { sizePt: 10, align: "both" }));
  }

  // ---- APARTADO 5 ----
  parts.push(pXml("5. Metodología didáctica a aplicar", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, outlineLevel: 0, bookmarkId: 5, bookmarkName: "sec_5" }));
  if (!pushOverrideLines(5)) {
    for (const t of center.methodologyText) parts.push(pXml(t, { sizePt: 10, align: "both" }));
    parts.push(pXml("5.1 Modificaciones en casos extraordinarios", { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 100 }));
    for (const t of center.extraordinaryText) parts.push(pXml(t, { sizePt: 10, align: "both" }));
  }

  // ---- APARTADO 6 ----
  parts.push(pXml("6. Procedimientos e instrumentos de evaluación con criterios de calificación", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, outlineLevel: 0, bookmarkId: 6, bookmarkName: "sec_6" }));
  if (!pushOverrideLines(6)) {
    parts.push(pXml("Con el fin de asignar al alumnado la calificación final se tendrá en cuenta:", { sizePt: 10, align: "both" }));
    for (const [label, pct] of Object.entries(validation.instrumentTotals)) {
      parts.push(bulletXml(`${label}: ${pct}% de la nota final.`));
    }

    parts.push(pXml("6.1 Instrumentos de evaluación y condiciones de acceso a la Formación FEOE/DUAL", { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 100 }));
    parts.push(bulletXml(fillPlaceholders(center.dualAccessTemplate.academicCriteria, ph)));
    parts.push(bulletXml(fillPlaceholders(center.dualAccessTemplate.objectiveCriteria, ph)));
    parts.push(pXml("Faltas de asistencia en empresa:", { bold: true, sizePt: 9.5, spaceBefore: 60 }));
    parts.push(pXml(fillPlaceholders(center.dualAccessTemplate.absencesText, ph), { sizePt: 9.5, align: "both" }));
    parts.push(pXml("Condiciones particulares de acceso a la Formación FEOE/DUAL:", { bold: true, sizePt: 9.5, spaceBefore: 80 }));
    parts.push(bulletXml(fillPlaceholders(center.dualAccessTemplate.keyModulesCondition, ph), 9.5));
    parts.push(bulletXml(fillPlaceholders(center.dualAccessTemplate.lossEvalCondition, ph), 9.5));
    parts.push(bulletXml(fillPlaceholders(center.dualAccessTemplate.accidentCondition, ph), 9.5));
    parts.push(pXml(center.dualAccessTemplate.clarificationNote, { italic: true, sizePt: 9.5, align: "both" }));

    parts.push(pXml("6.2 Medidas de recuperación", { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 100 }));
    for (const t of center.recoveryText) parts.push(bulletXml(t, 9.5));

    parts.push(pXml("6.3 Alumnado con pérdida de evaluación continua", { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 100 }));
    for (const t of center.lossContinuousEvalText) parts.push(pXml(fillPlaceholders(t, ph), { sizePt: 9.5, align: "both" }));
  }

  // ---- APARTADO 7 ----
  parts.push(pXml("7. Procedimientos para valorar el desarrollo de la Programación didáctica", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, outlineLevel: 0, bookmarkId: 7, bookmarkName: "sec_7" }));
  if (!pushOverrideLines(7)) {
    for (const t of center.pdEvaluationText) parts.push(pXml(t, { sizePt: 10, align: "both" }));
  }

  // ---- APARTADO 8 ----
  parts.push(pXml("8. Secuenciación de Unidades de Trabajo por Evaluación", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, outlineLevel: 0, bookmarkId: 8, bookmarkName: "sec_8" }));
  pushOverrideLines(8);
  const seqRows: CellDef[][] = [
    [
      { lines: ["EVALUACIÓN"], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["Nº U.T."], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["NOMBRE DE LA U.T."], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["HORAS"], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["PESO"], bold: true, align: "center", shading: "E2E8F0" },
    ],
    ...draft.units.map((u) => [
      { lines: [u.evaluation], bold: true, align: "center" as const },
      { lines: [u.isDual ? `UT ${u.number} (DUAL)` : `UT ${u.number}`], bold: true, align: "center" as const },
      { lines: [u.title] },
      { lines: [`${u.hours} h`], align: "center" as const },
      { lines: [`${u.weight}%`], bold: true, align: "center" as const },
    ]),
    [
      { lines: ["TOTAL"], bold: true, align: "center", shading: "F1F5F9", colSpan: 3 },
      { lines: [`${validation.totalCenterHours} h centro${validation.totalDualHours ? ` + ${validation.totalDualHours} h DUAL` : ""}`], bold: true, align: "center", shading: "F1F5F9" },
      { lines: [`${validation.totalWeight}%`], bold: true, align: "center", shading: "F1F5F9" },
    ],
  ];
  parts.push(tableXml(seqRows, [1400, 1400, 3960, 1400, 1200]));

  parts.push(pXml("Calendario Dual (FEOE):", { bold: true, sizePt: 10, keepWithNext: true, spaceBefore: 120 }));
  parts.push(
    tableXml(
      [
        [
          { lines: ["Grupo"], bold: true, align: "center", shading: "E2E8F0" },
          { lines: ["Tipo de empresa"], bold: true, align: "center", shading: "E2E8F0" },
          { lines: ["Nº Horas (Módulo)"], bold: true, align: "center", shading: "E2E8F0" },
          { lines: ["Periodo FEOE"], bold: true, align: "center", shading: "E2E8F0" },
        ],
        [
          { lines: [levelCal.label], bold: true, align: "center" },
          { lines: ["Empresas del sector"], align: "center" },
          { lines: [String(validation.totalDualHours)], bold: true, align: "center" },
          { lines: [`${levelCal.feoeRange} (${levelCal.feoeDays} días)`], align: "center" },
        ],
      ],
      [1600, 2600, 1800, 3360]
    )
  );

  // ---- APARTADOS 9 y 10 ----
  parts.push(pXml("9. Actividades extraescolares relacionadas con el módulo", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, outlineLevel: 0, bookmarkId: 9, bookmarkName: "sec_9" }));
  pushOverrideLines(9);
  parts.push(
    tableXml(
      [
        [{ lines: ["Primer trimestre"], bold: true, shading: "F8FAFC" }, { lines: [draft.extracurricular.t1 || "—"] }],
        [{ lines: ["Segundo trimestre"], bold: true, shading: "F8FAFC" }, { lines: [draft.extracurricular.t2 || "—"] }],
        [{ lines: ["Tercer trimestre"], bold: true, shading: "F8FAFC" }, { lines: [draft.extracurricular.t3 || "—"] }],
      ],
      [2500, 6860]
    )
  );

  parts.push(pXml("10. Actividades complementarias", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 140, outlineLevel: 0, bookmarkId: 10, bookmarkName: "sec_10" }));
  pushOverrideLines(10);
  parts.push(
    tableXml(
      [
        [{ lines: ["Primer trimestre"], bold: true, shading: "F8FAFC" }, { lines: [draft.complementary.t1 || "—"] }],
        [{ lines: ["Segundo trimestre"], bold: true, shading: "F8FAFC" }, { lines: [draft.complementary.t2 || "—"] }],
        [{ lines: ["Tercer trimestre"], bold: true, shading: "F8FAFC" }, { lines: [draft.complementary.t3 || "—"] }],
      ],
      [2500, 6860]
    )
  );

  // ---- APARTADO 11: FICHAS DE UNIDADES DE TRABAJO ----
  parts.push(pXml("11. Unidades de Trabajo del módulo", { bold: true, sizePt: 11, pageBreakBefore: true, keepWithNext: true, outlineLevel: 0, bookmarkId: 11, bookmarkName: "sec_11" }));
  pushOverrideLines(11);

  for (const u of draft.units) {
    const unitCes = draft.ceAssignments.filter((a) => a.unitId === u.id);
    const byRa = new Map<number, string[]>();
    for (const a of unitCes) {
      if (!byRa.has(a.raNumber)) byRa.set(a.raNumber, []);
      byRa.get(a.raNumber)!.push(a.ceLetter);
    }
    const ceLines = Array.from(byRa.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([raNum, lets]) => `RA${raNum} (${lets.sort().join(", ")})`);

    const aeLines = u.isDual
      ? [`Diario de seguimiento de prácticas (${u.weight}%)`]
      : u.evaluationItems && u.evaluationItems.length > 0
        ? u.evaluationItems.map((it) => `${it.label} (${it.weight}%)`)
        : [
            `Prueba objetiva UT${u.number} (${u.examWeight}%)`,
            `Actividades en el aula UT${u.number} (${u.activitiesWeight}%)`,
            ...(u.notebookWeight > 0 ? [`Cuaderno de prácticas (${u.notebookWeight}%)`] : []),
          ];

    const autoConceptsFromRa: string[] = [];
    if (u.concepts.length === 0) {
      for (const raNum of Array.from(byRa.keys()).sort((a, b) => a - b)) {
        const blk = curriculum.basicContents[raNum - 1];
        if (blk) {
          autoConceptsFromRa.push(`${blk.block}:`, ...blk.items.map((it) => `– ${it}`));
        }
      }
    }
    const conceptLines = u.concepts.length > 0 ? u.concepts : autoConceptsFromRa;
    const activityLines =
      u.teachingActivities.length > 0
        ? u.teachingActivities
        : (curriculum.teachingGuidelines || []).slice(0, 3);

    parts.push(pXml("", { spaceBefore: 40, spaceAfter: 20 }));
    parts.push(
      tableXml(
        [
          [
            { lines: ["Nº"], bold: true, align: "center", shading: "E2E8F0" },
            { lines: ["NOMBRE DE LA U.T."], bold: true, align: "center", shading: "E2E8F0" },
            { lines: ["%"], bold: true, align: "center", shading: "E2E8F0" },
            { lines: ["TIEMPO (h)"], bold: true, align: "center", shading: "E2E8F0" },
          ],
          [
            { lines: [`UT: ${u.number}`], bold: true, align: "center" },
            { lines: [u.title], bold: true },
            { lines: [`${u.weight}%`], bold: true, align: "center" },
            { lines: [`${u.hours} h`], bold: true, align: "center" },
          ],
          [
            { lines: ["Procedimientos / Actitudes"], bold: true, shading: "F1F5F9", colSpan: 2 },
            { lines: ["Conceptos"], bold: true, shading: "F1F5F9", colSpan: 2 },
          ],
          [
            { lines: u.procedures.length ? u.procedures : ["—"], colSpan: 2 },
            { lines: conceptLines.length ? conceptLines : ["—"], colSpan: 2 },
          ],
          [
            { lines: ["Actividades de Enseñanza-Aprendizaje"], bold: true, shading: "F1F5F9", colSpan: 2 },
            { lines: ["Actividades de Evaluación (%)"], bold: true, shading: "F1F5F9" },
            { lines: ["RA / CE"], bold: true, shading: "F1F5F9" },
          ],
          [
            { lines: activityLines.length ? activityLines : ["—"], colSpan: 2 },
            { lines: aeLines },
            { lines: ceLines.length ? ceLines : ["—"] },
          ],
        ],
        [1200, 4400, 2260, 1500]
      )
    );
  }

  // ---- CUADRO RESUMEN DE RA, CE Y AE ----
  parts.push(pXml("CUADRO RESUMEN DE RA, CE Y ACTIVIDADES DE EVALUACIÓN", { bold: true, sizePt: 11, pageBreakBefore: true, keepWithNext: true }));
  const unitMap = new Map(draft.units.map((u) => [u.id, u]));
  const summaryRows: CellDef[][] = [
    [
      { lines: ["RA"], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["CE"], bold: true, align: "center", shading: "E2E8F0" },
      { lines: ["AE / UT"], bold: true, align: "center", shading: "E2E8F0" },
    ],
    ...curriculum.ras.map((ra) => {
      const raAssigns = draft.ceAssignments.filter((a) => a.raNumber === ra.number);
      const grouped = new Map<string, string[]>();
      for (const a of raAssigns) {
        const u = unitMap.get(a.unitId);
        if (!u) continue;
        const label = u.isDual ? "DUAL" : `UT${u.number} ${a.activityGroup}`;
        if (!grouped.has(label)) grouped.set(label, []);
        grouped.get(label)!.push(a.ceLetter);
      }
      const aeSummary = Array.from(grouped.entries()).map(
        ([lbl, lets]) => `${lbl} (${lets.sort().join(",")})`
      );
      return [
        { lines: [`${ra.number}. ${ra.title}`], sizePt: 8.5 },
        { lines: ra.ces.map((c) => `${c.letter}) ${c.text}`), sizePt: 8.5 },
        { lines: aeSummary.length ? aeSummary : ["—"], align: "center" as const, sizePt: 8.5 },
      ];
    }),
  ];
  parts.push(tableXml(summaryRows, [2200, 5060, 2100]));

  // ---- TABLA DE PESOS RA / UT / AE ----
  parts.push(pXml("TABLA DE PESOS: RA / UT (%) / AE", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160 }));
  const sortedUnits = [...draft.units].sort((a, b) => (a.isDual ? 1 : 0) - (b.isDual ? 1 : 0) || a.number - b.number);
  const weightHeader: CellDef[] = [
    { lines: ["RA"], bold: true, align: "center", shading: "E2E8F0", sizePt: 8 },
    ...sortedUnits.map((u) => ({
      lines: [u.isDual ? `UT${u.number}\nDUAL` : `UT${u.number}`],
      bold: true,
      align: "center" as const,
      shading: "E2E8F0",
      sizePt: 8,
    })),
    { lines: ["TOTAL"], bold: true, align: "center", shading: "E2E8F0", sizePt: 8 },
  ];

  // Precompute share per (ra, unit)
  const unitRaShares = new Map<string, number>();
  for (const u of sortedUnits) {
    const uAssigns = draft.ceAssignments.filter((a) => a.unitId === u.id);
    if (uAssigns.length === 0) continue;
    const raCounts = new Map<number, number>();
    for (const a of uAssigns) raCounts.set(a.raNumber, (raCounts.get(a.raNumber) || 0) + 1);
    for (const [raNum, cnt] of raCounts.entries()) {
      const share = Math.round(((u.weight * cnt) / uAssigns.length) * 10) / 10;
      unitRaShares.set(`${raNum}:${u.id}`, share);
    }
  }

  const weightRows: CellDef[][] = [
    weightHeader,
    ...curriculum.ras.map((ra) => {
      const summary = validation.raSummaries.find((s) => s.raNumber === ra.number);
      return [
        { lines: [`RA${ra.number}`], bold: true, align: "center" as const, sizePt: 8 },
        ...sortedUnits.map((u) => {
          const share = unitRaShares.get(`${ra.number}:${u.id}`);
          return {
            lines: [share ? `${share}%` : ""],
            align: "center" as const,
            sizePt: 8,
          };
        }),
        { lines: [`${summary?.totalWeight ?? 0}%`], bold: true, align: "center" as const, sizePt: 8 },
      ];
    }),
    [
      { lines: ["TOTAL"], bold: true, align: "center", shading: "F1F5F9", sizePt: 8 },
      ...sortedUnits.map((u) => ({
        lines: [`${u.weight}%`],
        bold: true,
        align: "center" as const,
        shading: "F1F5F9",
        sizePt: 8,
      })),
      { lines: [`${validation.totalWeight}%`], bold: true, align: "center", shading: "F1F5F9", sizePt: 8 },
    ],
  ];
  parts.push(tableXml(weightRows));

  // ---- APARTADOS 12, 13, 14 ----
  const secLogos = loadSection12And13Logos();
  const extraRels: string[] = [];
  secLogos.values.forEach((icon, idx) => {
    if (!icon.buffer) return;
    const rId = `rId${21 + idx}`;
    zip.file(`word/media/${icon.filename}`, icon.buffer);
    extraRels.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${icon.filename}"/>`
    );
  });
  if (secLogos.redInnovas.buffer) {
    zip.file(`word/media/${secLogos.redInnovas.filename}`, secLogos.redInnovas.buffer);
    extraRels.push(
      `<Relationship Id="rId26" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${secLogos.redInnovas.filename}"/>`
    );
  }
  const docRelsFile = zip.file("word/_rels/document.xml.rels");
  if (docRelsFile && extraRels.length > 0) {
    let relsXml = await docRelsFile.async("string");
    relsXml = relsXml.replace("</Relationships>", `${extraRels.join("")}</Relationships>`);
    zip.file("word/_rels/document.xml.rels", relsXml);
  }

  parts.push(pXml("12. Tratamiento transversal de la Educación en Valores", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 160, outlineLevel: 0, bookmarkId: 12, bookmarkName: "sec_12" }));
  pushOverrideLines(12);
  parts.push(
    tableXml(
      [
        [
          { lines: ["Nº"], bold: true, align: "center", shading: "E2E8F0" },
          { lines: ["Valor"], bold: true, shading: "E2E8F0" },
          { lines: ["Logo"], bold: true, align: "center", shading: "E2E8F0" },
          { lines: ["UT / Activ. E-A"], bold: true, align: "center", shading: "E2E8F0" },
        ],
        ...center.values.map((v, idx) => {
          const icon = secLogos.values[idx];
          const rId = `rId${21 + idx}`;
          return [
            { lines: [String(v.number)], bold: true, align: "center" as const },
            { lines: [v.title] },
            icon?.buffer
              ? {
                  lines: ["Logo"],
                  rawInnerXmlLines: [
                    inlineImageRunXml(rId, icon.widthCm, icon.heightCm, 100 + idx, icon.key),
                  ],
                }
              : { lines: ["—"] },
            { lines: ["—"] },
          ];
        }),
      ],
      [750, 4810, 1400, 2400]
    )
  );

  parts.push(pXml("13. Concreción de los planes, redes y proyectos del centro", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 140, outlineLevel: 0, bookmarkId: 13, bookmarkName: "sec_13" }));
  pushOverrideLines(13);
  parts.push(
    tableXml(
      [
        [
          { lines: ["Nº"], bold: true, align: "center", shading: "E2E8F0" },
          { lines: ["Logo de la red"], bold: true, align: "center", shading: "E2E8F0" },
          { lines: ["Eje Temático"], bold: true, shading: "E2E8F0" },
          { lines: ["Módulos"], bold: true, align: "center", shading: "E2E8F0" },
        ],
        ...center.networks.map((n, idx) => [
          { lines: [String(n.number)], bold: true, align: "center" as const },
          secLogos.redInnovas.buffer
            ? {
                lines: ["RED InnovAS"],
                rawInnerXmlLines: [
                  inlineImageRunXml(
                    "rId26",
                    secLogos.redInnovas.widthCm,
                    secLogos.redInnovas.heightCm,
                    200 + idx,
                    `redInnovas${idx + 1}`
                  ),
                ],
              }
            : { lines: ["RED InnovAS"] },
          { lines: [n.title] },
          { lines: [curriculum.acronym], bold: true },
        ]),
      ],
      [750, 1650, 5260, 1700]
    )
  );

  parts.push(pXml("14. Materiales, recursos didácticos y/o referencias bibliográficas", { bold: true, sizePt: 11, keepWithNext: true, spaceBefore: 140, outlineLevel: 0, bookmarkId: 14, bookmarkName: "sec_14" }));
  parts.push(pXml("Espacios:", { bold: true, sizePt: 10 }));
  for (const s of draft.spaces) parts.push(bulletXml(s, 9.5));
  parts.push(pXml("Materiales y equipamiento:", { bold: true, sizePt: 10, spaceBefore: 60 }));
  for (const m of draft.materials) parts.push(bulletXml(m, 9.5));
  parts.push(pXml("Equipos informáticos:", { bold: true, sizePt: 10, spaceBefore: 60 }));
  for (const it of draft.itEquipment) parts.push(bulletXml(it, 9.5));
  pushOverrideLines(14);

  const newDocXml = `${prefix}${parts.join("")}${sectPr}${suffix}`;
  zip.file("word/document.xml", newDocXml);

  const settingsFile = zip.file("word/settings.xml");
  if (settingsFile) {
    let settingsXml = await settingsFile.async("string");
    if (!settingsXml.includes("updateFields")) {
      settingsXml = settingsXml.replace(
        "</w:settings>",
        '<w:updateFields w:val="true"/></w:settings>'
      );
      zip.file("word/settings.xml", settingsXml);
    }
  }

  const footerFile = zip.file("word/footer1.xml");
  if (footerFile) {
    let footerXml = await footerFile.async("string");
    footerXml = footerXml.replace(
      /(Curso:\s*<\/w:t><\/w:r>(?:[\s\S]{0,400}?)<w:t[^>]*>)\s*\/(\s*<\/w:t>)/,
      `$1${draft.schoolYear}$2`
    );
    zip.file("word/footer1.xml", footerXml);
  }

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
