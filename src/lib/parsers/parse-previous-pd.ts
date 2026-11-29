import JSZip from "jszip";
import { extractText } from "unpdf";
import type { CeAssignment, UnitOfWork } from "../types";

export interface ParsedPreviousPd {
  ok: boolean;
  error?: string;
  detectedTitle?: string;
  units: UnitOfWork[];
  ceAssignments: CeAssignment[];
  summary: string;
}

function stripXmlTags(xml: string): string {
  return xml
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function parseCeTokens(
  ceText: string,
  unitId: string,
  isDual: boolean
): CeAssignment[] {
  const results: CeAssignment[] = [];
  const lines = ceText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  let lineIdx = 0;

  for (const line of lines) {
    const matches = line.matchAll(/RA\s*(\d+)\s*\(([^)]+)\)/gi);
    let matchedInLine = false;
    for (const m of matches) {
      matchedInLine = true;
      const raNumber = parseInt(m[1], 10);
      const letters = m[2]
        .split(/[,\s]+/)
        .map((x) => x.trim().toLowerCase())
        .filter((x) => /^[a-z]$/.test(x));
      const grp: "AE1" | "AE2" | "DUAL" = isDual
        ? "DUAL"
        : lineIdx === 0
          ? "AE1"
          : "AE2";
      for (const ceLetter of letters) {
        results.push({ raNumber, ceLetter, unitId, activityGroup: grp });
      }
    }
    if (matchedInLine) lineIdx++;
  }
  return results;
}

export async function parsePreviousPdDocx(buffer: Buffer): Promise<ParsedPreviousPd> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const docFile = zip.file("word/document.xml");
    if (!docFile) {
      return {
        ok: false,
        error: "El archivo .docx no contiene un documento válido (falta word/document.xml).",
        units: [],
        ceAssignments: [],
        summary: "",
      };
    }

    const xml = await docFile.async("string");
    const tables = xml.match(/<w:tbl[\s\S]*?<\/w:tbl>/g) || [];
    const units: UnitOfWork[] = [];
    const ceAssignments: CeAssignment[] = [];

    for (let i = 0; i < tables.length; i++) {
      const tbl = tables[i];
      const rows = tbl.match(/<w:tr[\s\S]*?<\/w:tr>/g) || [];
      if (rows.length < 2) continue;

      const r1Cells = (rows[1].match(/<w:tc[\s\S]*?<\/w:tc>/g) || []).map(stripXmlTags);
      const utMatch = r1Cells[0]?.match(/UT\s*:?\s*(\d+)/i);
      if (!utMatch) continue;

      const utNum = parseInt(utMatch[1], 10);
      const title = (r1Cells[1] || `Unidad de Trabajo ${utNum}`).replace(/\s+/g, " ").trim();
      const weight = parseInt((r1Cells[2] || r1Cells[3] || "0").replace(/[^\d]/g, ""), 10) || 0;
      const hours = parseInt((r1Cells[r1Cells.length - 1] || "0").replace(/[^\d]/g, ""), 10) || 0;
      const isDual = /dual|feoe/i.test(title);
      const unitId = `ut-${utNum}`;

      let procedures: string[] = [];
      let concepts: string[] = [];
      if (rows.length >= 5) {
        const r4Cells = (rows[4].match(/<w:tc[\s\S]*?<\/w:tc>/g) || []).map(stripXmlTags);
        procedures = (r4Cells[0] || "").split(/\n+/).map((s) => s.trim()).filter(Boolean);
        concepts = (r4Cells[1] || r4Cells[2] || "").split(/\n+/).map((s) => s.trim()).filter(Boolean);
      }

      // Inspect next table for Actividades & CEs
      let examWeight = 0;
      let activitiesWeight = 0;
      let notebookWeight = 0;
      let teachingActivities: string[] = [];

      if (i + 1 < tables.length) {
        const nextRows = tables[i + 1].match(/<w:tr[\s\S]*?<\/w:tr>/g) || [];
        const dataRow = nextRows[nextRows.length - 1];
        if (dataRow) {
          const cells = (dataRow.match(/<w:tc[\s\S]*?<\/w:tc>/g) || []).map(stripXmlTags);
          if (cells.length >= 3) {
            teachingActivities = cells[0].split(/\n+/).map((s) => s.trim()).filter(Boolean);
            for (const line of cells[1].split(/\n+/)) {
              const pm = line.match(/\((\d+)\s*%\)/);
              if (!pm) continue;
              const v = parseInt(pm[1], 10);
              if (/prueba/i.test(line)) examWeight += v;
              else if (/actividad/i.test(line)) activitiesWeight += v;
              else if (/cuaderno/i.test(line)) notebookWeight += v;
            }
            const parsedCes = parseCeTokens(cells[2], unitId, isDual);
            ceAssignments.push(...parsedCes);
          }
        }
      }

      if (!isDual && examWeight + activitiesWeight + notebookWeight === 0 && weight > 0) {
        examWeight = Math.round(weight * 0.5);
        activitiesWeight = Math.round(weight * 0.25);
        notebookWeight = weight - examWeight - activitiesWeight;
      }

      units.push({
        id: unitId,
        number: utNum,
        title,
        evaluation: isDual ? "2ª" : utNum <= 4 ? "1ª" : utNum <= 6 ? "2ª" : "3ª",
        hours,
        weight,
        isDual,
        examWeight: isDual ? 0 : examWeight,
        activitiesWeight: isDual ? 0 : activitiesWeight,
        notebookWeight: isDual ? 0 : notebookWeight,
        procedures,
        concepts,
        teachingActivities,
      });
    }

    if (units.length === 0) {
      return {
        ok: false,
        error: "No se detectaron fichas de Unidades de Trabajo (UT) con la plantilla oficial PC.01-POC.02 F1.",
        units: [],
        ceAssignments: [],
        summary: "",
      };
    }

    const totalH = units.filter((u) => !u.isDual).reduce((s, u) => s + u.hours, 0);
    const dualH = units.filter((u) => u.isDual).reduce((s, u) => s + u.hours, 0);
    return {
      ok: true,
      units,
      ceAssignments,
      summary: `Detectadas ${units.length} UTs · ${totalH} h centro${dualH ? ` + ${dualH} h DUAL` : ""} · ${ceAssignments.length} CEs vinculados.`,
    };
  } catch {
    return {
      ok: false,
      error: "No se pudo leer el archivo .docx. Comprueba que no esté dañado.",
      units: [],
      ceAssignments: [],
      summary: "",
    };
  }
}

export async function parsePreviousPdPdf(buffer: Buffer): Promise<ParsedPreviousPd> {
  try {
    const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
    if (!text || text.trim().length < 100) {
      return {
        ok: false,
        error: "El PDF no contiene texto seleccionable (puede ser un documento escaneado).",
        units: [],
        ceAssignments: [],
        summary: "",
      };
    }

    const units: UnitOfWork[] = [];
    const regex = /UT\s*:\s*(\d+)\s+([^\n]+?)\s+(\d{1,2})\s+(\d{1,3})\b/g;
    const seen = new Set<number>();
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const num = parseInt(m[1], 10);
      if (seen.has(num)) continue;
      seen.add(num);
      const title = m[2].trim();
      const weight = parseInt(m[3], 10);
      const hours = parseInt(m[4], 10);
      const isDual = /dual|feoe/i.test(title);
      const examWeight = isDual ? 0 : Math.round(weight * 0.5);
      const activitiesWeight = isDual ? 0 : Math.round(weight * 0.25);
      const notebookWeight = isDual ? 0 : weight - examWeight - activitiesWeight;

      units.push({
        id: `ut-${num}`,
        number: num,
        title,
        evaluation: isDual ? "2ª" : num <= 4 ? "1ª" : num <= 6 ? "2ª" : "3ª",
        hours,
        weight,
        isDual,
        examWeight,
        activitiesWeight,
        notebookWeight,
        procedures: [],
        concepts: [],
        teachingActivities: [],
      });
    }

    if (units.length === 0) {
      return {
        ok: false,
        error: "No se pudieron identificar Unidades de Trabajo (UT: N) en este PDF. Prueba a subir el archivo .docx original o empezar desde el currículo.",
        units: [],
        ceAssignments: [],
        summary: "",
      };
    }

    const totalH = units.filter((u) => !u.isDual).reduce((s, u) => s + u.hours, 0);
    const dualH = units.filter((u) => u.isDual).reduce((s, u) => s + u.hours, 0);
    return {
      ok: true,
      units,
      ceAssignments: [],
      summary: `Detectadas ${units.length} UTs desde PDF · ${totalH} h centro${dualH ? ` + ${dualH} h DUAL` : ""}. Revisa la asignación de CEs en el Paso 3.`,
    };
  } catch {
    return {
      ok: false,
      error: "No se pudo procesar el PDF. Comprueba que el archivo es un PDF válido.",
      units: [],
      ceAssignments: [],
      summary: "",
    };
  }
}
