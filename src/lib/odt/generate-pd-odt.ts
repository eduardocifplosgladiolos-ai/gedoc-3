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
import { escXml } from "../docx/xml-helpers";

function fillPlaceholders(template: string, map: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(map)) {
    out = out.replaceAll(`{{${k}}}`, v);
  }
  return out;
}

function odtP(text: string, style = "P_Body"): string {
  return `<text:p text:style-name="${style}">${escXml(text)}</text:p>`;
}

function odtTable(
  name: string,
  headers: string[],
  rows: string[][],
  colCount: number
): string {
  const cols = `<table:table-column table:number-columns-repeated="${colCount}"/>`;
  const hdrRow = `<table:table-row>${headers
    .map(
      (h) =>
        `<table:table-cell table:style-name="Cell_Hdr" office:value-type="string"><text:p text:style-name="P_Cell_Bold">${escXml(h)}</text:p></table:table-cell>`
    )
    .join("")}</table:table-row>`;

  const bodyRows = rows
    .map(
      (r) =>
        `<table:table-row>${r
          .map((cell) => {
            const lines = cell.split("\n").filter((l, i, arr) => l.length > 0 || arr.length === 1);
            return `<table:table-cell table:style-name="Cell_Body" office:value-type="string">${lines
              .map((l) => `<text:p text:style-name="P_Cell">${escXml(l)}</text:p>`)
              .join("")}</table:table-cell>`;
          })
          .join("")}</table:table-row>`
    )
    .join("");

  return `<table:table table:name="${escXml(name)}" table:style-name="Tbl_Main">${cols}${hdrRow}${bodyRows}</table:table>`;
}

export async function generatePdOdt(
  draft: PdDraft,
  curriculum: CurriculumModule,
  calendar: CalendarConfig,
  center: CenterDefaults
): Promise<Buffer> {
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

  // Extract the 3 official header logos from templates/PC01-POC02-F1-base.docx
  const tplPath = path.join(process.cwd(), "templates", "PC01-POC02-F1-base.docx");
  const tplZip = await JSZip.loadAsync(fs.readFileSync(tplPath));
  const logo1 = await tplZip.file("word/media/image1.png")?.async("nodebuffer");
  const logo2 = await tplZip.file("word/media/image2.png")?.async("nodebuffer");
  const logo3 = await tplZip.file("word/media/image5.jpg")?.async("nodebuffer");

  const body: string[] = [];

  // Portada
  body.push(odtP("", "P_Body"));
  body.push(odtP(curriculum.name.toUpperCase(), "P_Cover_Title"));
  body.push(odtP(`(${curriculum.acronym})`, "P_Cover_Sub"));
  body.push(odtP(`Código MEC ${curriculum.code}`, "P_Cover_Sub"));
  body.push(odtP(draft.schoolYear, "P_Cover_Sub"));
  body.push(odtP(curriculum.cycle, "P_Cover_Meta"));
  body.push(odtP(center.centerName, "P_Cover_Meta"));
  if (curriculum.competenceUnit) body.push(odtP(curriculum.competenceUnit, "P_Cover_Italic"));

  // Índice (page break)
  body.push(odtP("ÍNDICE DE APARTADOS", "P_Heading_Break"));
  const tocTitles = [
    "Unidad de competencia y competencias asociadas al módulo",
    "Objetivos del módulo",
    "Resultados de aprendizaje, criterios de evaluación y contenidos",
    "Adaptaciones de acceso al currículo",
    "Metodología didáctica a aplicar",
    "Procedimientos e instrumentos de evaluación",
    "Procedimientos para valorar el desarrollo de la PD",
    "Secuenciación de Unidades de Trabajo por Evaluación",
    "Actividades extraescolares",
    "Actividades complementarias",
    "Unidades de Trabajo del módulo",
    "Tratamiento transversal de la Educación en Valores",
    "Concreción de los planes, redes y proyectos del centro",
    "Materiales, recursos didácticos y referencias bibliográficas",
  ];
  body.push(
    odtTable(
      "Tabla_Indice",
      ["Nº", "Apartado"],
      tocTitles.map((t, i) => [String(i + 1), t]),
      2
    )
  );

  // Apartados 1, 2, 3
  body.push(odtP("1. Unidad de competencia y competencias asociadas al módulo", "P_Heading_Break"));
  if (curriculum.competenceUnit) body.push(odtP(curriculum.competenceUnit, "P_Bold"));
  for (const c of curriculum.competencies) body.push(odtP(c));

  body.push(odtP("2. Objetivos del módulo", "P_Heading"));
  for (const o of curriculum.objectives) body.push(odtP(o));

  if (curriculum.competencies.length > 0 || curriculum.objectives.length > 0) {
    body.push(odtP("Anexo I: Relación de Competencias y Objetivos asociados al módulo", "P_Bold"));
    const utRange =
      draft.units.length > 0
        ? `UT ${Math.min(...draft.units.map((u) => u.number))}–UT ${Math.max(...draft.units.map((u) => u.number))}`
        : "—";
    const maxLen = Math.max(curriculum.competencies.length, curriculum.objectives.length);
    const relRows: string[][] = [];
    for (let i = 0; i < maxLen; i++) {
      const c = curriculum.competencies[i] || "";
      const o = curriculum.objectives[i] || "";
      const cLet = c.match(/^([a-zñ]\))/i)?.[1] || (c ? "•" : "");
      const oLet = o.match(/^([a-zñ]\))/i)?.[1] || (o ? "•" : "");
      relRows.push([cLet, c ? utRange : "", oLet, o ? utRange : ""]);
    }
    body.push(
      odtTable(
        "Tabla_Anexo_I",
        ["Competencia", "Unidades de Trabajo", "Objetivo general", "Unidades de Trabajo"],
        relRows,
        4
      )
    );
  }

  body.push(odtP("3. Resultados de aprendizaje, criterios de evaluación y contenidos", "P_Heading"));
  for (const ra of curriculum.ras) {
    body.push(odtP(`${ra.number}. ${ra.title}`, "P_Bold"));
    for (const ce of ra.ces) body.push(odtP(`${ce.letter}) ${ce.text}`));
  }

  // Apartados 4 y 5
  body.push(odtP("4. Adaptaciones de acceso al currículo", "P_Heading"));
  for (const t of center.adaptationsText) body.push(odtP(t));

  body.push(odtP("5. Metodología didáctica a aplicar", "P_Heading"));
  for (const t of center.methodologyText) body.push(odtP(t));
  body.push(odtP("5.1 Modificaciones en casos extraordinarios", "P_Bold"));
  for (const t of center.extraordinaryText) body.push(odtP(t));

  // Apartado 6
  body.push(odtP("6. Procedimientos e instrumentos de evaluación con criterios de calificación", "P_Heading"));
  for (const [label, pct] of Object.entries(validation.instrumentTotals)) {
    body.push(odtP(`• ${label}: ${pct}% de la nota final.`));
  }
  body.push(odtP("6.1 Condiciones de acceso a la Formación FEOE/DUAL", "P_Bold"));
  body.push(odtP(`• ${fillPlaceholders(center.dualAccessTemplate.academicCriteria, ph)}`));
  body.push(odtP(`• ${fillPlaceholders(center.dualAccessTemplate.objectiveCriteria, ph)}`));
  body.push(odtP(fillPlaceholders(center.dualAccessTemplate.absencesText, ph)));
  body.push(odtP(`• ${fillPlaceholders(center.dualAccessTemplate.keyModulesCondition, ph)}`));
  body.push(odtP(`• ${fillPlaceholders(center.dualAccessTemplate.lossEvalCondition, ph)}`));
  body.push(odtP(`• ${fillPlaceholders(center.dualAccessTemplate.accidentCondition, ph)}`));
  body.push(odtP(center.dualAccessTemplate.clarificationNote));

  body.push(odtP("6.2 Medidas de recuperación", "P_Bold"));
  for (const t of center.recoveryText) body.push(odtP(`• ${t}`));

  body.push(odtP("6.3 Alumnado con pérdida de evaluación continua", "P_Bold"));
  for (const t of center.lossContinuousEvalText) body.push(odtP(fillPlaceholders(t, ph)));

  // Apartado 7
  body.push(odtP("7. Procedimientos para valorar el desarrollo de la Programación didáctica", "P_Heading"));
  for (const t of center.pdEvaluationText) body.push(odtP(t));

  // Apartado 8
  body.push(odtP("8. Secuenciación de Unidades de Trabajo por Evaluación", "P_Heading"));
  body.push(
    odtTable(
      "Tabla_Secuenciacion",
      ["Evaluación", "UT", "Nombre", "Horas", "Peso"],
      [
        ...draft.units.map((u) => [
          u.evaluation,
          u.isDual ? `UT ${u.number} (DUAL)` : `UT ${u.number}`,
          u.title,
          `${u.hours} h`,
          `${u.weight}%`,
        ]),
        [
          "TOTAL",
          "",
          "",
          `${validation.totalCenterHours} h centro${validation.totalDualHours ? ` + ${validation.totalDualHours} h DUAL` : ""}`,
          `${validation.totalWeight}%`,
        ],
      ],
      5
    )
  );
  body.push(odtP("Calendario Dual (FEOE):", "P_Bold"));
  body.push(
    odtTable(
      "Tabla_Dual",
      ["Grupo", "Tipo de empresa", "Horas módulo", "Periodo FEOE"],
      [[levelCal.label, "Empresas del sector", String(validation.totalDualHours), `${levelCal.feoeRange} (${levelCal.feoeDays} días)`]],
      4
    )
  );

  // Apartados 9 y 10
  body.push(odtP("9. Actividades extraescolares", "P_Heading"));
  body.push(
    odtTable(
      "Tabla_Extraescolares",
      ["Trimestre", "Actividad"],
      [
        ["1.er trimestre", draft.extracurricular.t1 || "—"],
        ["2.º trimestre", draft.extracurricular.t2 || "—"],
        ["3.er trimestre", draft.extracurricular.t3 || "—"],
      ],
      2
    )
  );
  body.push(odtP("10. Actividades complementarias", "P_Heading"));
  body.push(
    odtTable(
      "Tabla_Complementarias",
      ["Trimestre", "Actividad"],
      [
        ["1.er trimestre", draft.complementary.t1 || "—"],
        ["2.º trimestre", draft.complementary.t2 || "—"],
        ["3.er trimestre", draft.complementary.t3 || "—"],
      ],
      2
    )
  );

  // Apartado 11: Fichas de UTs
  body.push(odtP("11. Unidades de Trabajo del módulo", "P_Heading_Break"));
  for (const u of draft.units) {
    const unitCes = draft.ceAssignments.filter((a) => a.unitId === u.id);
    const byRa = new Map<number, string[]>();
    for (const a of unitCes) {
      if (!byRa.has(a.raNumber)) byRa.set(a.raNumber, []);
      byRa.get(a.raNumber)!.push(a.ceLetter);
    }
    const ceLines = Array.from(byRa.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([raNum, lets]) => `RA${raNum} (${lets.sort().join(", ")})`)
      .join("\n");

    const aeLines = u.isDual
      ? `Diario de seguimiento de prácticas (${u.weight}%)`
      : u.evaluationItems && u.evaluationItems.length > 0
        ? u.evaluationItems.map((it) => `${it.label} (${it.weight}%)`).join("\n")
        : [
            `Prueba objetiva UT${u.number} (${u.examWeight}%)`,
            `Actividades en el aula UT${u.number} (${u.activitiesWeight}%)`,
            ...(u.notebookWeight > 0 ? [`Cuaderno de prácticas (${u.notebookWeight}%)`] : []),
          ].join("\n");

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

    body.push(odtP(`UT ${u.number}: ${u.title} (${u.weight}% · ${u.hours} h)`, "P_Bold"));
    body.push(
      odtTable(
        `Tabla_UT_${u.number}`,
        ["Procedimientos / Actividades E-A", "Conceptos", "Pruebas de evaluación (%)", "RA / CE"],
        [[
          [...u.procedures, ...activityLines].join("\n") || "—",
          conceptLines.join("\n") || "—",
          aeLines,
          ceLines || "—",
        ]],
        4
      )
    );
  }

  // Cuadro resumen
  body.push(odtP("CUADRO RESUMEN DE RA, CE Y ACTIVIDADES DE EVALUACIÓN", "P_Heading_Break"));
  const unitMap = new Map(draft.units.map((u) => [u.id, u]));
  body.push(
    odtTable(
      "Tabla_Resumen_RA",
      ["RA", "CE", "UT / AE"],
      curriculum.ras.map((ra) => {
        const raAssigns = draft.ceAssignments.filter((a) => a.raNumber === ra.number);
        const grouped = new Map<string, string[]>();
        for (const a of raAssigns) {
          const u = unitMap.get(a.unitId);
          if (!u) continue;
          const label = u.isDual ? "DUAL" : `UT${u.number} ${a.activityGroup}`;
          if (!grouped.has(label)) grouped.set(label, []);
          grouped.get(label)!.push(a.ceLetter);
        }
        return [
          `${ra.number}. ${ra.title}`,
          ra.ces.map((c) => `${c.letter}) ${c.text}`).join("\n"),
          Array.from(grouped.entries()).map(([l, cs]) => `${l} (${cs.sort().join(",")})`).join("\n") || "—",
        ];
      }),
      3
    )
  );

  // Tabla de pesos RA / UT / AE
  body.push(odtP("TABLA DE PESOS: RA / UT (%) / AE", "P_Heading"));
  const sortedUnits = [...draft.units].sort(
    (a, b) => (a.isDual ? 1 : 0) - (b.isDual ? 1 : 0) || a.number - b.number
  );
  const unitRaShares = new Map<string, number>();
  for (const u of sortedUnits) {
    const uAssigns = draft.ceAssignments.filter((a) => a.unitId === u.id);
    if (uAssigns.length === 0) continue;
    const raCounts = new Map<number, number>();
    for (const a of uAssigns) raCounts.set(a.raNumber, (raCounts.get(a.raNumber) || 0) + 1);
    for (const [raNum, cnt] of raCounts.entries()) {
      unitRaShares.set(
        `${raNum}:${u.id}`,
        Math.round(((u.weight * cnt) / uAssigns.length) * 10) / 10
      );
    }
  }
  const weightHeaders = [
    "RA",
    ...sortedUnits.map((u) => (u.isDual ? `UT${u.number} DUAL` : `UT${u.number}`)),
    "TOTAL",
  ];
  const weightRows = [
    ...curriculum.ras.map((ra) => {
      const sum = validation.raSummaries.find((s) => s.raNumber === ra.number);
      return [
        `RA${ra.number}`,
        ...sortedUnits.map((u) => {
          const share = unitRaShares.get(`${ra.number}:${u.id}`);
          return share ? `${share}%` : "";
        }),
        `${sum?.totalWeight ?? 0}%`,
      ];
    }),
    [
      "TOTAL",
      ...sortedUnits.map((u) => `${u.weight}%`),
      `${validation.totalWeight}%`,
    ],
  ];
  body.push(odtTable("Tabla_Pesos_RA_UT", weightHeaders, weightRows, weightHeaders.length));

  // Apartados 12, 13, 14
  body.push(odtP("12. Tratamiento transversal de la Educación en Valores", "P_Heading"));
  body.push(odtTable("Tabla_Valores", ["Nº", "Valor"], center.values.map((v) => [String(v.number), v.title]), 2));

  body.push(odtP("13. Concreción de los planes, redes y proyectos del centro", "P_Heading"));
  body.push(odtTable("Tabla_Redes", ["Nº", "Eje Temático"], center.networks.map((n) => [String(n.number), n.title]), 2));

  body.push(odtP("14. Materiales, recursos didácticos y referencias bibliográficas", "P_Heading"));
  for (const s of draft.spaces) body.push(odtP(`• Espacio: ${s}`));
  for (const m of draft.materials) body.push(odtP(`• Material: ${m}`));
  for (const it of draft.itEquipment) body.push(odtP(`• Equipo TIC: ${it}`));

  const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:font-face-decls>
    <style:font-face style:name="Arial" svg:font-family="Arial" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"/>
  </office:font-face-decls>
  <office:automatic-styles>
    <style:style style:name="P_Body" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.06cm" fo:margin-bottom="0.14cm"/>
      <style:text-properties style:font-name="Arial" fo:font-size="10pt"/>
    </style:style>
    <style:style style:name="P_Bold" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.22cm" fo:margin-bottom="0.10cm" fo:keep-with-next="always"/>
      <style:text-properties style:font-name="Arial" fo:font-size="10pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="P_Heading" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.35cm" fo:margin-bottom="0.16cm" fo:keep-with-next="always"/>
      <style:text-properties style:font-name="Arial" fo:font-size="11.5pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="P_Heading_Break" style:family="paragraph">
      <style:paragraph-properties fo:break-before="page" fo:margin-bottom="0.20cm" fo:keep-with-next="always"/>
      <style:text-properties style:font-name="Arial" fo:font-size="11.5pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="P_Cover_Title" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center" fo:margin-top="2.5cm" fo:margin-bottom="0.4cm"/>
      <style:text-properties style:font-name="Arial" fo:font-size="18pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="P_Cover_Sub" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center" fo:margin-bottom="0.3cm"/>
      <style:text-properties style:font-name="Arial" fo:font-size="14pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="P_Cover_Meta" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center" fo:margin-top="0.4cm" fo:margin-bottom="0.2cm"/>
      <style:text-properties style:font-name="Arial" fo:font-size="12pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="P_Cover_Italic" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center" fo:margin-top="0.5cm"/>
      <style:text-properties style:font-name="Arial" fo:font-size="10pt" fo:font-style="italic"/>
    </style:style>
    <style:style style:name="P_Cell" style:family="paragraph">
      <style:text-properties style:font-name="Arial" fo:font-size="9pt"/>
    </style:style>
    <style:style style:name="P_Cell_Bold" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center"/>
      <style:text-properties style:font-name="Arial" fo:font-size="9pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Tbl_Main" style:family="table">
      <style:table-properties style:width="17cm" table:align="margins" fo:margin-top="0.15cm" fo:margin-bottom="0.25cm"/>
    </style:style>
    <style:style style:name="Cell_Hdr" style:family="table-cell">
      <style:table-cell-properties fo:background-color="#E2E8F0" fo:padding="0.14cm" fo:border="0.5pt solid #94A3B8"/>
    </style:style>
    <style:style style:name="Cell_Body" style:family="table-cell">
      <style:table-cell-properties fo:padding="0.12cm" fo:border="0.5pt solid #CBD5E1"/>
    </style:style>
  </office:automatic-styles>
  <office:body>
    <office:text>${body.join("")}</office:text>
  </office:body>
</office:document-content>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"
  office:version="1.2">
  <office:font-face-decls>
    <style:font-face style:name="Arial" svg:font-family="Arial"/>
  </office:font-face-decls>
  <office:automatic-styles>
    <style:page-layout style:name="pm1">
      <style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="1.5cm" fo:margin-bottom="1.8cm" fo:margin-left="2cm" fo:margin-right="2cm"/>
      <style:header-style><style:header-footer-properties fo:min-height="1.8cm" fo:margin-bottom="0.35cm"/></style:header-style>
    </style:page-layout>
    <style:style style:name="Hdr_Tbl" style:family="table">
      <style:table-properties style:width="17cm" table:align="margins"/>
    </style:style>
    <style:style style:name="Hdr_Col_1" style:family="table-column">
      <style:table-column-properties style:column-width="2.2cm"/>
    </style:style>
    <style:style style:name="Hdr_Col_2" style:family="table-column">
      <style:table-column-properties style:column-width="2.6cm"/>
    </style:style>
    <style:style style:name="Hdr_Col_3" style:family="table-column">
      <style:table-column-properties style:column-width="9.2cm"/>
    </style:style>
    <style:style style:name="Hdr_Col_4" style:family="table-column">
      <style:table-column-properties style:column-width="3.0cm"/>
    </style:style>
    <style:style style:name="Hdr_Cell" style:family="table-cell">
      <style:table-cell-properties fo:padding="0.08cm" fo:border="0.5pt solid #334155" style:vertical-align="middle"/>
    </style:style>
    <style:style style:name="Hdr_P_Green" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center"/>
      <style:text-properties style:font-name="Arial" fo:font-size="7pt" fo:font-weight="bold" fo:color="#15803D"/>
    </style:style>
    <style:style style:name="Hdr_P_Sub" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center"/>
      <style:text-properties style:font-name="Arial" fo:font-size="7pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Hdr_P_Small" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center"/>
      <style:text-properties style:font-name="Arial" fo:font-size="7pt"/>
    </style:style>
    <style:style style:name="Hdr_Center" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center"/>
    </style:style>
  </office:automatic-styles>
  <office:master-styles>
    <style:master-page style:name="Standard" style:page-layout-name="pm1">
      <style:header>
        <table:table table:name="Cabecera_Oficial" table:style-name="Hdr_Tbl">
          <table:table-column table:style-name="Hdr_Col_1"/>
          <table:table-column table:style-name="Hdr_Col_2"/>
          <table:table-column table:style-name="Hdr_Col_3"/>
          <table:table-column table:style-name="Hdr_Col_4"/>
          <table:table-row>
            <table:table-cell table:style-name="Hdr_Cell">
              <text:p text:style-name="Hdr_Center">${logo1 ? `<draw:frame text:anchor-type="as-char" svg:width="1.8cm" svg:height="1.6cm"><draw:image xlink:href="Pictures/logo1.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>` : ""}</text:p>
            </table:table-cell>
            <table:table-cell table:style-name="Hdr_Cell">
              <text:p text:style-name="Hdr_Center">${logo3 ? `<draw:frame text:anchor-type="as-char" svg:width="2.3cm" svg:height="1.4cm"><draw:image xlink:href="Pictures/logo3.jpg" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>` : ""}</text:p>
            </table:table-cell>
            <table:table-cell table:style-name="Hdr_Cell">
              <text:p text:style-name="Hdr_P_Green">PC.01-POC.02. ELABORACIÓN DE LAS PROGRAMACIONES DIDÁCTICAS</text:p>
              <text:p text:style-name="Hdr_P_Sub">F1. Índice Programación Módulos LOE</text:p>
              <text:p text:style-name="Hdr_P_Small">${escXml(center.editionLabel)}  |  ${escXml(center.editionDate)}  |  Página <text:page-number/> de <text:page-count/></text:p>
            </table:table-cell>
            <table:table-cell table:style-name="Hdr_Cell">
              <text:p text:style-name="Hdr_Center">${logo2 ? `<draw:frame text:anchor-type="as-char" svg:width="2.5cm" svg:height="1.2cm"><draw:image xlink:href="Pictures/logo2.png" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>` : ""}</text:p>
            </table:table-cell>
          </table:table-row>
        </table:table>
      </style:header>
    </style:master-page>
  </office:master-styles>
</office:document-styles>`;

  const manifestEntries = [
    `<manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>`,
    `<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>`,
    `<manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>`,
    ...(logo1 ? [`<manifest:file-entry manifest:full-path="Pictures/logo1.png" manifest:media-type="image/png"/>`] : []),
    ...(logo2 ? [`<manifest:file-entry manifest:full-path="Pictures/logo2.png" manifest:media-type="image/png"/>`] : []),
    ...(logo3 ? [`<manifest:file-entry manifest:full-path="Pictures/logo3.jpg" manifest:media-type="image/jpeg"/>`] : []),
  ];

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  ${manifestEntries.join("\n  ")}
</manifest:manifest>`;

  const odt = new JSZip();
  odt.file("mimetype", "application/vnd.oasis.opendocument.text", { compression: "STORE" });
  odt.file("content.xml", contentXml);
  odt.file("styles.xml", stylesXml);
  odt.file("META-INF/manifest.xml", manifestXml);
  if (logo1) odt.file("Pictures/logo1.png", logo1);
  if (logo2) odt.file("Pictures/logo2.png", logo2);
  if (logo3) odt.file("Pictures/logo3.jpg", logo3);

  return odt.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
