import { getCurriculumById } from "./catalog";
import type {
  CalendarConfig,
  CeAssignment,
  CurriculumModule,
  PdDraft,
  RaWeightSummary,
  UnitOfWork,
  ValidationResult,
} from "./types";

export function validateDraft(
  draft: PdDraft,
  curriculum: CurriculumModule,
  calendar: CalendarConfig
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const unitMap = new Map<string, UnitOfWork>(draft.units.map((u) => [u.id, u]));

  let centerWeight = 0;
  let dualWeight = 0;
  let totalCenterHours = 0;
  let totalDualHours = 0;
  let examTotal = 0;
  let activitiesTotal = 0;
  let notebookTotal = 0;
  const instrumentTotals: Record<string, number> = {};

  const unitMismatches: { unitNumber: number; unitWeight: number; aeSum: number }[] = [];

  for (const u of draft.units) {
    if (u.isDual) {
      dualWeight += u.weight;
      totalDualHours += u.hours;
      if (u.weight > 0) {
        instrumentTotals["Diario de seguimiento de prácticas (FEOE/DUAL)"] =
          (instrumentTotals["Diario de seguimiento de prácticas (FEOE/DUAL)"] || 0) + u.weight;
      }
    } else {
      centerWeight += u.weight;
      totalCenterHours += u.hours;
      let aeSum = 0;
      if (u.evaluationItems && u.evaluationItems.length > 0) {
        for (const item of u.evaluationItems) {
          aeSum += item.weight;
          if (item.weight > 0) {
            instrumentTotals[item.label] = (instrumentTotals[item.label] || 0) + item.weight;
          }
          if (/prueba/i.test(item.label)) examTotal += item.weight;
          else if (/actividad/i.test(item.label)) activitiesTotal += item.weight;
          else if (/cuaderno/i.test(item.label)) notebookTotal += item.weight;
        }
      } else {
        examTotal += u.examWeight;
        activitiesTotal += u.activitiesWeight;
        notebookTotal += u.notebookWeight;
        aeSum = u.examWeight + u.activitiesWeight + u.notebookWeight;
        if (u.examWeight > 0)
          instrumentTotals["Pruebas objetivas (Exámenes)"] =
            (instrumentTotals["Pruebas objetivas (Exámenes)"] || 0) + u.examWeight;
        if (u.activitiesWeight > 0)
          instrumentTotals["Actividades en el aula"] =
            (instrumentTotals["Actividades en el aula"] || 0) + u.activitiesWeight;
        if (u.notebookWeight > 0)
          instrumentTotals["Cuadernos de prácticas"] =
            (instrumentTotals["Cuadernos de prácticas"] || 0) + u.notebookWeight;
      }
      if (aeSum !== u.weight) {
        unitMismatches.push({ unitNumber: u.number, unitWeight: u.weight, aeSum });
        errors.push(
          `UT ${u.number} (${u.title}): el peso de la unidad (${u.weight}%) no coincide con la suma de sus pruebas (${aeSum}%).`
        );
      }
    }
  }

  const totalWeight = centerWeight + dualWeight;
  if (totalWeight !== 100) {
    const diff = totalWeight - 100;
    errors.push(
      `El peso total de las unidades es ${totalWeight}% (${diff > 0 ? `+${diff}%` : `${diff}%`} respecto al 100% obligatorio).`
    );
  }

  // Check CE coverage and duplicates
  const seenCount = new Map<string, number>();
  for (const a of draft.ceAssignments) {
    if (!unitMap.has(a.unitId)) continue;
    const key = `${a.raNumber}:${a.ceLetter.toLowerCase()}`;
    seenCount.set(key, (seenCount.get(key) || 0) + 1);
  }

  const orphanCes: { raNumber: number; ceLetter: string }[] = [];
  const duplicateCes: { raNumber: number; ceLetter: string }[] = [];
  let totalCes = 0;
  let coveredCes = 0;

  for (const ra of curriculum.ras) {
    for (const ce of ra.ces) {
      totalCes += 1;
      const key = `${ra.number}:${ce.letter.toLowerCase()}`;
      const count = seenCount.get(key) || 0;
      if (count === 0) {
        orphanCes.push({ raNumber: ra.number, ceLetter: ce.letter });
      } else {
        coveredCes += 1;
        if (count > 1) {
          duplicateCes.push({ raNumber: ra.number, ceLetter: ce.letter });
        }
      }
    }
  }

  if (orphanCes.length > 0) {
    const sample = orphanCes
      .slice(0, 5)
      .map((c) => `RA${c.raNumber} ${c.ceLetter})`)
      .join(", ");
    errors.push(
      `Faltan ${orphanCes.length} criterio(s) de evaluación por asignar: ${sample}${orphanCes.length > 5 ? "…" : ""}.`
    );
  }

  if (duplicateCes.length > 0) {
    const sample = duplicateCes
      .slice(0, 5)
      .map((c) => `RA${c.raNumber} ${c.ceLetter})`)
      .join(", ");
    errors.push(
      `Hay ${duplicateCes.length} criterio(s) duplicado(s) entre unidades/DUAL: ${sample}${duplicateCes.length > 5 ? "…" : ""}.`
    );
  }

  // Compute proportional RA weights from unit assignments
  const unitRaCeCounts = new Map<string, Map<number, number>>();
  for (const a of draft.ceAssignments) {
    if (!unitMap.has(a.unitId)) continue;
    if (!unitRaCeCounts.has(a.unitId)) unitRaCeCounts.set(a.unitId, new Map());
    const m = unitRaCeCounts.get(a.unitId)!;
    m.set(a.raNumber, (m.get(a.raNumber) || 0) + 1);
  }

  const raCenterWeight = new Map<number, number>();
  const raDualWeight = new Map<number, number>();

  for (const u of draft.units) {
    const raCounts = unitRaCeCounts.get(u.id);
    if (!raCounts || raCounts.size === 0) continue;
    const totalInUnit = Array.from(raCounts.values()).reduce((a, b) => a + b, 0);
    for (const [raNum, cnt] of raCounts.entries()) {
      const share = (u.weight * cnt) / totalInUnit;
      if (u.isDual) {
        raDualWeight.set(raNum, (raDualWeight.get(raNum) || 0) + share);
      } else {
        raCenterWeight.set(raNum, (raCenterWeight.get(raNum) || 0) + share);
      }
    }
  }

  const raSummaries: RaWeightSummary[] = curriculum.ras.map((ra) => {
    const cov = ra.ces.filter(
      (ce) => (seenCount.get(`${ra.number}:${ce.letter.toLowerCase()}`) || 0) >= 1
    ).length;
    const cw = Math.round((raCenterWeight.get(ra.number) || 0) * 10) / 10;
    const dw = Math.round((raDualWeight.get(ra.number) || 0) * 10) / 10;
    return {
      raNumber: ra.number,
      centerWeight: cw,
      dualWeight: dw,
      totalWeight: Math.round((cw + dw) * 10) / 10,
      coveredCes: cov,
      totalCes: ra.ces.length,
    };
  });

  // Check hours vs calendar real capacity
  const levelCal = calendar.levels[draft.level];
  if (levelCal && draft.weeklyHours > 0) {
    const evalHours: Record<string, number> = { "1ª": 0, "2ª": 0, "3ª": 0 };
    for (const u of draft.units) {
      if (!u.isDual) {
        evalHours[u.evaluation] = (evalHours[u.evaluation] || 0) + u.hours;
      }
    }
    for (const block of levelCal.blocks) {
      if (block.label.includes("FEOE/DUAL") && !block.label.includes("Pre-FEOE")) continue;
      const cap = Math.round(block.weeks * draft.weeklyHours);
      const assigned = evalHours[block.evaluation] || 0;
      if (assigned > cap) {
        warnings.push(
          `${block.label} (${block.dateRange}): tienes ${assigned} h asignadas en centro, pero a ${draft.weeklyHours} h/sem el bloque tiene ~${cap} h reales.`
        );
      }
    }
  }

  return {
    isValid: errors.length === 0,
    totalWeight,
    centerWeight,
    dualWeight,
    totalCenterHours,
    totalDualHours,
    examTotal,
    activitiesTotal,
    notebookTotal,
    instrumentTotals,
    totalCes,
    coveredCes,
    orphanCes,
    duplicateCes,
    unitMismatches,
    raSummaries,
    errors,
    warnings,
  };
}

export function createPresetDraft(moduleId: "rsa-0857" | "rte-0854"): PdDraft {
  const now = new Date().toISOString();
  if (moduleId === "rsa-0857") {
    const units: UnitOfWork[] = [
      { id: "ut-9", number: 9, title: "Prevención de riesgos y eliminación de residuos", evaluation: "1ª", hours: 8, weight: 5, isDual: false, examWeight: 2, activitiesWeight: 2, notebookWeight: 1, procedures: ["Identificar riesgos de manipulación de material y aparatos del taller.", "Clasificar los residuos generados para su retirada selectiva."], concepts: ["Plan de PRL y normativa en prótesis dental.", "Gestión ambiental de residuos."], teachingActivities: ["Actividades en el aula", "Proyección de vídeos y diapositivas"] },
      { id: "ut-1", number: 1, title: "Obtención de modelos bucales", evaluation: "1ª", hours: 20, weight: 10, isDual: false, examWeight: 5, activitiesWeight: 3, notebookWeight: 2, procedures: ["Vaciar impresiones y recortar modelos.", "Reconocer pines y preparar sistemas de zocalado."], concepts: ["Yeso dental y manipulación de escayolas.", "Pines y técnicas de zocalado."], teachingActivities: ["Vaciado de modelos (*)", "Reconocimiento de pines", "Zocalado de modelos (*)"] },
      { id: "ut-2", number: 2, title: "Obtención de muñones individualizados", evaluation: "1ª", hours: 20, weight: 10, isDual: false, examWeight: 5, activitiesWeight: 2, notebookWeight: 3, procedures: ["Aplicar técnicas de individualización de muñones.", "Montar modelos en articulador con muñones desmontables."], concepts: ["Tipos de tallados y preparación de muñones.", "Montaje en articulador."], teachingActivities: ["Actividades en el aula", "Obtención de muñones individuales mediante troquelado"] },
      { id: "ut-3", number: 3, title: "Modelado dental", evaluation: "1ª", hours: 32, weight: 15, isDual: false, examWeight: 8, activitiesWeight: 4, notebookWeight: 3, procedures: ["Seleccionar instrumental y ceras de modelado.", "Aplicar técnicas de adición e inmersión respetando forma y grosor."], concepts: ["Ceras de modelado y técnica Peter K. Thomas.", "Control de ajustes y contactos en cera."], teachingActivities: ["Actividades en el aula", "Encerado de coronas dentales (Peter K. Thomas)"] },
      { id: "ut-4", number: 4, title: "Preparación de estructuras para el colado", evaluation: "1ª", hours: 10, weight: 8, isDual: false, examWeight: 4, activitiesWeight: 2, notebookWeight: 2, procedures: ["Incorporar bebederos de calibre y longitud precisa.", "Manipular revestimientos y rellenar cilindro eliminando tensión superficial."], concepts: ["Bebederos, respiraderos y cilindros.", "Revestimientos y expansión."], teachingActivities: ["Actividades en el aula", "Proyección de vídeos y diapositivas"] },
      { id: "ut-5", number: 5, title: "Colado de estructuras en cera", evaluation: "2ª", hours: 10, weight: 8, isDual: false, examWeight: 4, activitiesWeight: 2, notebookWeight: 2, procedures: ["Programar hornos de precalentamiento y controlar tiempos.", "Aplicar protocolos de seguridad y EPIs ignífugos."], concepts: ["Técnica de la cera perdida y hornos.", "Aleaciones metálicas y análisis del colado."], teachingActivities: ["Actividades en el aula", "Proyección de vídeos y diapositivas"] },
      { id: "ut-6", number: 6, title: "Ajuste de estructuras, repasado del metal y pulido", evaluation: "2ª", hours: 10, weight: 4, isDual: false, examWeight: 2, activitiesWeight: 1, notebookWeight: 1, procedures: ["Reconocer máquinas de fusión, colado y aleaciones.", "Interpretar técnicas de repasado y pulido metálico."], concepts: ["Equipamiento de fusión y aleaciones.", "Abrasivos, arenadoras e instrumentos rotatorios."], teachingActivities: ["Actividades en el aula", "Proyección de vídeos y diapositivas"] },
      { id: "ut-7", number: 7, title: "Sistema CAD-CAM", evaluation: "3ª", hours: 22, weight: 20, isDual: false, examWeight: 10, activitiesWeight: 5, notebookWeight: 5, procedures: ["Escanear modelos, diseñar estructuras y transmitir datos a fresadora.", "Gestionar fresado manual y copias de seguridad."], concepts: ["Tecnología CAD-CAM, Exocad y fresado.", "Zirconio, composites y titanio."], teachingActivities: ["Uso del escáner de modelos (*)", "Diseño digital en Exocad", "Uso de fresadora e impresora 3D"] },
      { id: "ut-8", number: 8, title: "Galvanoformación", evaluation: "3ª", hours: 8, weight: 5, isDual: false, examWeight: 3, activitiesWeight: 2, notebookWeight: 0, procedures: ["Describir el proceso electrolítico y aplicación de laca de plata.", "Verificar grosor obtenido."], concepts: ["Galvanoformación y sistemas telescópicos."], teachingActivities: ["Actividades en el aula", "Proyección de vídeos y diapositivas"] },
      { id: "ut-10", number: 10, title: "DUAL (Formación en empresa)", evaluation: "2ª", hours: 83, weight: 15, isDual: true, examWeight: 0, activitiesWeight: 0, notebookWeight: 0, procedures: ["Comprobar ajuste, ribete palatino y antagonista en cera (RA2 f, g).", "Ejecutar colado metálico, recuperación, arenado, repasado, pulido y uso de EPI (RA5 c–i).", "Realizar sinterizado y ajuste de estructuras CAD-CAM (RA6 g, h)."], concepts: ["Control de ajuste en cera.", "Colado, repasado, pulido y EPIs.", "Sinterización y ajuste CAD-CAM."], teachingActivities: ["Ajuste en modelo y antagonista en cera", "Colado, recuperación y acabado metálico en laboratorio", "Sinterizado y ajuste CAD-CAM"] },
    ];
    const assign = (ra: number, letters: string, unitId: string, grp: "AE1" | "AE2" | "DUAL"): CeAssignment[] =>
      letters.split("").map((ceLetter) => ({ raNumber: ra, ceLetter, unitId, activityGroup: grp }));
    const ceAssignments: CeAssignment[] = [
      ...assign(1, "abcd", "ut-1", "AE1"),
      ...assign(1, "g", "ut-1", "AE2"),
      ...assign(1, "ef", "ut-2", "AE1"),
      ...assign(1, "hij", "ut-2", "AE2"),
      ...assign(2, "abcd", "ut-3", "AE1"),
      ...assign(2, "eh", "ut-3", "AE2"),
      ...assign(2, "fg", "ut-10", "DUAL"),
      ...assign(3, "abcde", "ut-4", "AE1"),
      ...assign(3, "fgh", "ut-4", "AE2"),
      ...assign(4, "abcd", "ut-5", "AE1"),
      ...assign(4, "efghi", "ut-5", "AE2"),
      ...assign(5, "a", "ut-6", "AE1"),
      ...assign(5, "b", "ut-6", "AE2"),
      ...assign(5, "cdefghi", "ut-10", "DUAL"),
      ...assign(6, "abcde", "ut-7", "AE1"),
      ...assign(6, "fi", "ut-7", "AE2"),
      ...assign(6, "gh", "ut-10", "DUAL"),
      ...assign(7, "abcd", "ut-8", "AE1"),
      ...assign(7, "efg", "ut-8", "AE2"),
      ...assign(8, "abcd", "ut-9", "AE1"),
      ...assign(8, "ef", "ut-9", "AE2"),
    ];
    return {
      id: "draft-rsa-2026-2027",
      schoolYear: "2026-2027",
      moduleId: "rsa-0857",
      level: "2GS",
      weeklyHours: 8,
      dualHours: 83,
      keyModules: "«Restauraciones y estructuras metálicas en prótesis fija» y «Restauraciones y recubrimientos estéticos»",
      keyModulesEval: "primera",
      prlUnitLabel: "UT 9 / RA8",
      units,
      ceAssignments,
      extracurricular: { t1: "", t2: "Visita a CIFP Telde en Gran Canaria", t3: "" },
      complementary: { t1: "", t2: "", t3: "" },
      spaces: ["Aula-Taller de Prótesis Dentales (Aula 2.1)", "Aula MEDUSA", "Aula ATECA", "Cuarto de compresores (Fresadora, Impresora 3D)"],
      materials: ["Libros de texto, apuntes y aula virtual CAMPUS", "Modelos dentales en yeso e impresos 3D", "Micromotores, fresas, ceras, articuladores, vaporeta, arenadora, EPIs"],
      itEquipment: ["Ordenador y proyector en el aula", "Software Exocad educativo", "Escáner dental, impresora 3D resina y fresadora Millbox"],
      updatedAt: now,
    };
  }

  // RTE preset (Opción B: 85% centro + 15% FEOE/DUAL con RA5)
  const units: UnitOfWork[] = [
    { id: "ut-8", number: 8, title: "Prevención de riesgos laborales y protección medioambiental", evaluation: "1ª", hours: 10, weight: 8, isDual: false, examWeight: 4, activitiesWeight: 2, notebookWeight: 2, procedures: ["Clasificar riesgos y aplicar sistemas de seguridad en taller."], concepts: ["PRL, EPIs y gestión medioambiental de residuos."], teachingActivities: ["Infografías sobre normas de seguridad en taller dental"] },
    { id: "ut-1", number: 1, title: "Caracterización anatómica de los maxilares edéntulos", evaluation: "1ª", hours: 20, weight: 12, isDual: false, examWeight: 6, activitiesWeight: 3, notebookWeight: 3, procedures: ["Identificar rasgos anatómicos y confeccionar planchas base."], concepts: ["Anatomía del paciente edéntulo y plancha base."], teachingActivities: ["Vaciado y duplicado de modelos", "Elaboración de cubetas y planchas base"] },
    { id: "ut-2", number: 2, title: "Técnicas de montaje en prueba de prótesis completas", evaluation: "1ª", hours: 30, weight: 20, isDual: false, examWeight: 10, activitiesWeight: 5, notebookWeight: 5, procedures: ["Confeccionar rodillos de articulación y montar dientes artificiales."], concepts: ["Dientes artificiales, oclusión y rodillos de mordida."], teachingActivities: ["Elaboración de rodillos", "Montaje de dientes artificiales en prótesis completa"] },
    { id: "ut-3", number: 3, title: "Enmuflado", evaluation: "2ª", hours: 15, weight: 14, isDual: false, examWeight: 7, activitiesWeight: 3, notebookWeight: 4, procedures: ["Realizar encerado definitivo y enmuflado de la prótesis."], concepts: ["Modelado en cera, sellado periférico, enmuflado y escaldado."], teachingActivities: ["Encerado en prueba y definitivo", "Enmuflado de prótesis completa"] },
    { id: "ut-4", number: 4, title: "Resinas Acrílicas", evaluation: "2ª", hours: 5, weight: 4, isDual: false, examWeight: 2, activitiesWeight: 1, notebookWeight: 1, procedures: ["Empaquetar y polimerizar resinas acrílicas."], concepts: ["Clasificación de resinas y técnicas de empaquetado."], teachingActivities: ["Procesado, empaquetado y desenmuflado"] },
    { id: "ut-5", number: 5, title: "Remontado y tallado", evaluation: "2ª", hours: 10, weight: 8, isDual: false, examWeight: 4, activitiesWeight: 2, notebookWeight: 2, procedures: ["Remontar prótesis en articulador y realizar tallado selectivo."], concepts: ["Cambios dimensionales, dimensión vertical y reajuste oclusal."], teachingActivities: ["Remontaje en articulador", "Control de contactos prematuros"] },
    { id: "ut-6", number: 6, title: "Repasado, pulido y abrillantado", evaluation: "2ª", hours: 10, weight: 5, isDual: false, examWeight: 3, activitiesWeight: 1, notebookWeight: 1, procedures: ["Aplicar técnica base de repasado, pulido y abrillantado en centro."], concepts: ["Maquinaria, abrasivos y pastas de pulido."], teachingActivities: ["Repasado, pulido y abrillantado en aula-taller"] },
    { id: "ut-7", number: 7, title: "Reparaciones y rebases", evaluation: "2ª", hours: 10, weight: 14, isDual: false, examWeight: 6, activitiesWeight: 4, notebookWeight: 4, procedures: ["Realizar composturas de dientes/base y rebases indirectos."], concepts: ["Composturas simples/complejas y rebases."], teachingActivities: ["Rebase indirecto con brida Okklamat", "Taller práctico de composturas"] },
    { id: "ut-9", number: 9, title: "FEOE/DUAL (Acabado en laboratorio)", evaluation: "3ª", hours: 43, weight: 15, isDual: true, examWeight: 0, activitiesWeight: 0, notebookWeight: 0, procedures: ["Retirar prótesis de modelos maestros, rebajar a límites funcionales, modelar raíces, pulir, abrillantar y verificar calidad final (RA5 a–g)."], concepts: ["Desenmuflado, límites funcionales, anatomía gingival, maquinaria industrial y control de calidad."], teachingActivities: ["Acabado completo de prótesis en laboratorio y registro en CAMPUS"] },
  ];
  const assign = (ra: number, letters: string, unitId: string, grp: "AE1" | "AE2" | "DUAL"): CeAssignment[] =>
    letters.split("").map((ceLetter) => ({ raNumber: ra, ceLetter, unitId, activityGroup: grp }));
  const ceAssignments: CeAssignment[] = [
    ...assign(1, "ab", "ut-1", "AE1"),
    ...assign(1, "cd", "ut-2", "AE1"),
    ...assign(2, "aeh", "ut-1", "AE1"),
    ...assign(2, "bcd", "ut-2", "AE1"),
    ...assign(2, "fg", "ut-3", "AE2"),
    ...assign(3, "abcdef", "ut-3", "AE1"),
    ...assign(3, "ghi", "ut-4", "AE1"),
    ...assign(4, "abcd", "ut-5", "AE1"),
    ...assign(4, "efgh", "ut-5", "AE2"),
    ...assign(5, "d", "ut-6", "AE1"),
    ...assign(5, "abcefg", "ut-9", "DUAL"),
    ...assign(6, "abch", "ut-7", "AE1"),
    ...assign(6, "defgi", "ut-7", "AE2"),
    ...assign(7, "abcd", "ut-7", "AE1"),
    ...assign(7, "efg", "ut-7", "AE2"),
    ...assign(8, "abcde", "ut-8", "AE1"),
    ...assign(8, "f", "ut-8", "AE2"),
  ];
  return {
    id: "draft-rte-2026-2027",
    schoolYear: "2026-2027",
    moduleId: "rte-0854",
    level: "1GS",
    weeklyHours: 5,
    dualHours: 43,
    keyModules: "«Prótesis completas» y «Prótesis parciales»",
    keyModulesEval: "segunda",
    prlUnitLabel: "UT 8 / RA8",
    units,
    ceAssignments,
    extracurricular: { t1: "", t2: "", t3: "" },
    complementary: { t1: "", t2: "", t3: "" },
    spaces: ["Aula-Taller de Prótesis Dentales (Aula 2.1)", "Aula MEDUSA"],
    materials: ["Libros de texto, apuntes y aula virtual CAMPUS", "Muflas, olla polimerizadora, resinas acrílicas, dientes artificiales, pulidoras, EPIs"],
    itEquipment: ["Ordenador y proyector en el aula"],
    updatedAt: now,
  };
}

export function createEmptyDraft(curriculum: CurriculumModule): PdDraft {
  const ras = curriculum.ras;
  const n = Math.max(1, ras.length);
  const baseWeight = Math.floor(100 / n);
  const remWeight = 100 % n;
  const baseHours = Math.floor(curriculum.defaultCenterHours / n);
  const remHours = curriculum.defaultCenterHours % n;

  const units: UnitOfWork[] = ras.map((ra, idx) => {
    const weight = baseWeight + (idx < remWeight ? 1 : 0);
    const hours = baseHours + (idx < remHours ? 1 : 0);
    const examWeight = Math.round(weight * 0.5);
    const activitiesWeight = Math.round(weight * 0.25);
    const notebookWeight = weight - examWeight - activitiesWeight;
    const evaluation: "1ª" | "2ª" = idx < Math.ceil(n / 2) ? "1ª" : "2ª";

    const contentBlock = curriculum.basicContents[idx];
    const autoConcepts = contentBlock
      ? [
          `${contentBlock.block}:`,
          ...contentBlock.items.map((it) => `– ${it}`),
        ]
      : [];

    const guidelines = curriculum.teachingGuidelines || [];
    const autoActivities: string[] = [];
    if (guidelines.length > 0) {
      // Distribute RD teaching guidelines evenly across the N initial UTs
      const perUt = Math.max(1, Math.ceil(guidelines.length / n));
      const start = Math.floor((idx * guidelines.length) / n);
      const end = Math.max(start + 1, Math.floor(((idx + 1) * guidelines.length) / n));
      autoActivities.push(...guidelines.slice(start, Math.min(guidelines.length, Math.max(end, start + Math.min(perUt, 2)))));
    }

    return {
      id: `ut-ra-${ra.number}`,
      number: ra.number,
      title: `UT ${ra.number}: ${ra.title}`,
      evaluation,
      hours,
      weight,
      isDual: false,
      examWeight,
      activitiesWeight,
      notebookWeight,
      procedures: [],
      concepts: autoConcepts,
      teachingActivities: autoActivities,
    };
  });

  const ceAssignments: CeAssignment[] = [];
  for (const ra of ras) {
    const splitAt = Math.ceil(ra.ces.length / 2);
    ra.ces.forEach((ce, idx) => {
      ceAssignments.push({
        raNumber: ra.number,
        ceLetter: ce.letter,
        unitId: `ut-ra-${ra.number}`,
        activityGroup: idx < splitAt ? "AE1" : "AE2",
      });
    });
  }

  return {
    id: `draft-${curriculum.id}-${Date.now()}`,
    schoolYear: "2026-2027",
    moduleId: curriculum.id,
    customCurriculum: getCurriculumById(curriculum.id) ? undefined : curriculum,
    level: curriculum.level,
    weeklyHours: curriculum.defaultWeeklyHours,
    dualHours: curriculum.defaultDualHours,
    keyModules: "",
    keyModulesEval: curriculum.level.startsWith("1") ? "segunda" : "primera",
    prlUnitLabel: `UT ${ras.length} / RA${ras.length}`,
    units,
    ceAssignments,
    extracurricular: { t1: "", t2: "", t3: "" },
    complementary: { t1: "", t2: "", t3: "" },
    spaces: ["Aula-Taller del departamento"],
    materials: ["Apuntes, aula virtual CAMPUS y equipamiento de taller"],
    itEquipment: ["Ordenador y proyector en el aula"],
    updatedAt: new Date().toISOString(),
  };
}
