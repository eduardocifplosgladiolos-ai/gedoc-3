import { extractText } from "unpdf";
import type { CalendarConfig, CourseLevel, LevelCalendar } from "@/lib/types";

export interface ParsedCalendarResult {
  ok: boolean;
  calendar?: CalendarConfig;
  schoolYear?: string;
  detectedHighlights: string[];
  summary: string;
  error?: string;
}

function normalizeYearPair(y1Raw: string, y2Raw: string): { y1: number; y2: number; label: string } {
  const y1 = y1Raw.length === 2 ? 2000 + Number(y1Raw) : Number(y1Raw);
  const y2 = y2Raw.length === 2 ? 2000 + Number(y2Raw) : Number(y2Raw);
  return { y1, y2, label: `${y1}-${y2}` };
}

function cleanSpaces(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function parseCalendarText(rawText: string, baseCalendar: CalendarConfig): ParsedCalendarResult {
  const text = cleanSpaces(rawText);
  if (text.length < 30) {
    return {
      ok: false,
      detectedHighlights: [],
      summary: "",
      error:
        "El PDF parece ser una imagen escaneada sin capa de texto seleccionable. Sube el PDF digital del calendario escolar.",
    };
  }

  // Deep clone base calendar so any undetected fields keep sensible defaults
  const cal: CalendarConfig = JSON.parse(JSON.stringify(baseCalendar));
  const highlights: string[] = [];

  // 1. Detect school year (e.g. "CURSO 26-27", "CURSO 2026-2027", "2026/2027")
  const yearMatch =
    text.match(/CURSO\s+(?:ESCOLAR\s+)?(\d{2,4})\s*[-/–]\s*(\d{2,4})/i) ||
    text.match(/\b(20\d{2})\s*[-/–]\s*(20\d{2})\b/);
  let y1 = 2026;
  let y2 = 2027;
  if (yearMatch) {
    const norm = normalizeYearPair(yearMatch[1], yearMatch[2]);
    y1 = norm.y1;
    y2 = norm.y2;
    cal.schoolYear = norm.label;
    highlights.push(`Curso ${norm.label}`);
  } else {
    const parts = cal.schoolYear.split("-");
    y1 = Number(parts[0]) || 2026;
    y2 = Number(parts[1]) || y1 + 1;
  }

  // 2. Detect FEOE ranges for 2º GM/GS and 1º GM/GS
  // e.g. "FEOE grupos de 2º GM y GS del 8 feb. al 30 de abril (46 días)"
  const feoe2Match = text.match(
    /FEOE[^.]{0,30}2º[^0-9]{0,25}del\s+(\d{1,2}\s*(?:de\s+)?[a-záéíóú]+\.?)\s+al\s+(\d{1,2}\s*(?:de\s+)?[a-záéíóú]+\.?)(?:\s*\((\d+)\s*d[ií]as\))?/i
  );
  if (feoe2Match) {
    const range = `${feoe2Match[1].replace(/\.$/, "")} ${y2} - ${feoe2Match[2].replace(/\.$/, "")} ${y2}`;
    const days = feoe2Match[3] ? Number(feoe2Match[3]) : cal.levels["2GS"].feoeDays;
    (["2GS", "2GM"] as CourseLevel[]).forEach((lvl) => {
      cal.levels[lvl].feoeRange = range;
      cal.levels[lvl].feoeDays = days;
    });
    highlights.push(`FEOE 2º: ${range} (${days} días)`);
  }

  const feoe1Match = text.match(
    /FEOE[^.]{0,30}1º[^0-9]{0,25}del\s+(\d{1,2}\s*(?:de\s+)?[a-záéíóú]+\.?)\s+al\s+(\d{1,2}\s*(?:de\s+)?[a-záéíóú]+\.?)(?:\s*\((\d+)\s*d[ií]as\))?/i
  );
  if (feoe1Match) {
    const range = `${feoe1Match[1].replace(/\.$/, "")} ${y2} - ${feoe1Match[2].replace(/\.$/, "")} ${y2}`;
    const days = feoe1Match[3] ? Number(feoe1Match[3]) : cal.levels["1GS"].feoeDays;
    (["1GS", "1GM"] as CourseLevel[]).forEach((lvl) => {
      cal.levels[lvl].feoeRange = range;
      cal.levels[lvl].feoeDays = days;
    });
    highlights.push(`FEOE 1º: ${range} (${days} días)`);
  }

  // 3. Detect 1ª and 2ª evaluation dates
  const eval1Match = text.match(/1ª\s*Evaluaci[oó]n[^:]{0,35}:\s*(\d{1,2}(?:\s*y\s*\d{1,2})?)/i);
  const eval2Match = text.match(/2ª\s*Evaluaci[oó]n[^:]{0,35}:\s*(\d{1,2}(?:\s*y\s*\d{1,2})?)/i);
  const presMatch = text.match(/Presentaciones:\s*(\d{1,2}(?:\s*y\s*\d{1,2})?)/i);

  if (eval1Match) {
    const startDay = presMatch ? presMatch[1].split(/\s*y\s*/i)[0] : "21";
    const endDay = eval1Match[1].split(/\s*y\s*/i).pop() || eval1Match[1];
    (["1GS", "2GS", "1GM", "2GM"] as CourseLevel[]).forEach((lvl) => {
      if (cal.levels[lvl].blocks[0]) {
        cal.levels[lvl].blocks[0].dateRange = `${startDay} sept – ${endDay} dic ${y1}`;
      }
    });
    highlights.push(`1ª Eval: ${eval1Match[1]} dic ${y1}`);
  }

  if (eval2Match) {
    highlights.push(`2ª Eval: ${eval2Match[1]} mar ${y2}`);
  }

  // 4. Detect Pérdidas de evaluación continua
  const loss1Match = text.match(
    /P[eé]rdidas?\s+(?:de\s+)?evaluaci[oó]n\s+cont[ií]nua\s+1º[^:]{0,20}:\s*del\s+(\d{1,2}\s+al\s+\d{1,2})/i
  );
  if (loss1Match) {
    const val = `${loss1Match[1]} de abril de ${y2}`;
    cal.levels["1GS"].lossContinuousEvalWeek = val;
    cal.levels["1GM"].lossContinuousEvalWeek = val;
    highlights.push(`Pérdida eval. cont. 1º: ${val}`);
  }

  const loss2GsMatch = text.match(
    /P[eé]rdidas?\s+(?:de\s+)?evaluaci[oó]n\s+cont[ií]nua\s+2º\s*GS[^:]{0,15}:\s*del\s+(\d{1,2}\s+al\s+\d{1,2})/i
  );
  if (loss2GsMatch) {
    const val = `${loss2GsMatch[1]} de mayo de ${y2}`;
    cal.levels["2GS"].lossContinuousEvalWeek = val;
    highlights.push(`Pérdida eval. cont. 2º GS: ${val}`);
  }

  const loss2GmMatch = text.match(
    /P[eé]rdidas?\s+(?:de\s+)?evaluaci[oó]n\s+cont[ií]nua\s+2º\s*GM[^:]{0,15}:\s*del\s+(\d{1,2}\s+al\s+\d{1,2})/i
  );
  if (loss2GmMatch) {
    const val = `${loss2GmMatch[1]} de junio de ${y2}`;
    cal.levels["2GM"].lossContinuousEvalWeek = val;
    highlights.push(`Pérdida eval. cont. 2º GM: ${val}`);
  }

  // 5. Detect Final evaluations
  const fin2GsMatch = text.match(/Evaluaci[oó]n\s+final(?:\s+de\s+ciclo)?\s+2º\s*GS[^:]{0,15}:\s*(\d{1,2}(?:\s*y\s*\d{1,2})?)/i);
  if (fin2GsMatch) {
    cal.levels["2GS"].finalEvalDate = `${fin2GsMatch[1]} de mayo de ${y2}`;
    highlights.push(`Final 2º GS: ${cal.levels["2GS"].finalEvalDate}`);
  }

  const fin2GmMatch = text.match(/Evaluaci[oó]n\s+final(?:\s+de\s+ciclo)?\s+2º\s*GM[^:]{0,15}:\s*(\d{1,2}(?:\s*y\s*\d{1,2})?)/i);
  if (fin2GmMatch) {
    cal.levels["2GM"].finalEvalDate = `${fin2GmMatch[1]} de junio de ${y2}`;
    highlights.push(`Final 2º GM: ${cal.levels["2GM"].finalEvalDate}`);
  }

  const fin1Match = text.match(/Evaluaci[oó]n\s+final\s+1º\s*GM\s*y\s*1º\s*GS[^:]{0,15}:\s*(\d{1,2}(?:\s*y\s*\d{1,2})?)/i);
  if (fin1Match) {
    const val = `${fin1Match[1]} de junio de ${y2}`;
    cal.levels["1GS"].finalEvalDate = val;
    cal.levels["1GM"].finalEvalDate = val;
    highlights.push(`Final 1º GM/GS: ${val}`);
  }

  // Update block dateRange years if schoolYear changed
  const prevParts = baseCalendar.schoolYear.split("-");
  if (prevParts.length === 2 && (Number(prevParts[0]) !== y1 || Number(prevParts[1]) !== y2)) {
    (Object.values(cal.levels) as LevelCalendar[]).forEach((lvl) => {
      lvl.blocks.forEach((b) => {
        b.dateRange = b.dateRange
          .replaceAll(prevParts[0], String(y1))
          .replaceAll(prevParts[1], String(y2));
      });
    });
  }

  if (highlights.length === 0) {
    return {
      ok: false,
      detectedHighlights: [],
      summary: "",
      error:
        "No se reconocieron fechas de calendario escolar (curso, FEOE o evaluaciones) en este PDF.",
    };
  }

  return {
    ok: true,
    calendar: cal,
    schoolYear: cal.schoolYear,
    detectedHighlights: highlights,
    summary: `Calendario escolar aplicado (${highlights.slice(0, 4).join(" · ")}).`,
  };
}

export async function parseCalendarPdf(
  buffer: Buffer,
  baseCalendar: CalendarConfig
): Promise<ParsedCalendarResult> {
  try {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n") : String(result.text || "");
    return parseCalendarText(text, baseCalendar);
  } catch (err) {
    return {
      ok: false,
      detectedHighlights: [],
      summary: "",
      error: err instanceof Error ? err.message : "No se pudo leer el archivo PDF del calendario.",
    };
  }
}
