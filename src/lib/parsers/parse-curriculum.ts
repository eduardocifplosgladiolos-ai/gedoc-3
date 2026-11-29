import { extractText } from "unpdf";
import type { CurriculumModule, CurriculumRa } from "../types";

export function parseCurriculumText(
  rawText: string,
  meta?: Partial<Pick<CurriculumModule, "name" | "code" | "acronym" | "cycle" | "level">>
): CurriculumModule {
  const normalized = rawText.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n").map((l) => l.trim()).filter(Boolean);

  const ras: CurriculumRa[] = [];
  let currentRa: CurriculumRa | null = null;
  const basicContents: { block: string; items: string[] }[] = [];
  let inContents = false;
  let currentBlock: { block: string; items: string[] } | null = null;

  for (const line of lines) {
    if (/^contenidos\s+b[aá]sicos/i.test(line)) {
      inContents = true;
      currentRa = null;
      continue;
    }

    if (!inContents) {
      const raMatch = line.match(/^(\d{1,2})\.\s+([A-ZÁÉÍÓÚÑ].{8,})$/);
      const ceMatch = line.match(/^([a-z])\)\s+(.+)$/);

      if (raMatch && !/^criterios\s+de\s+evaluaci[oó]n/i.test(line)) {
        const num = parseInt(raMatch[1], 10);
        if (num >= 1 && num <= 15) {
          currentRa = { number: num, title: raMatch[2].trim(), ces: [] };
          ras.push(currentRa);
          continue;
        }
      }
      if (ceMatch && currentRa) {
        currentRa.ces.push({ letter: ceMatch[1], text: ceMatch[2].trim() });
      }
    } else {
      if (line.endsWith(":") && !line.startsWith("-") && !line.startsWith("–") && !line.startsWith("•")) {
        currentBlock = { block: line.slice(0, -1).trim(), items: [] };
        basicContents.push(currentBlock);
      } else if (currentBlock) {
        const clean = line.replace(/^[–\-•]\s*/, "").trim();
        if (clean) currentBlock.items.push(clean);
      }
    }
  }

  const code = meta?.code || "0000";
  const acronym = meta?.acronym || "MOD";
  const name = meta?.name || "Módulo importado de currículo oficial";

  return {
    id: `custom-${code}-${Date.now()}`,
    family: "Importado (TodoFP / BOE)",
    cycleShort: meta?.cycle || "Ciclo importado",
    code,
    acronym,
    name,
    cycle: meta?.cycle || "CFGS TÉCNICO SUPERIOR (DUAL)",
    level: meta?.level || "2GS",
    defaultWeeklyHours: 6,
    defaultCenterHours: 120,
    defaultDualHours: 40,
    competenceUnit: "",
    competencies: [],
    objectives: [],
    ras,
    basicContents,
  };
}

export async function parseCurriculumPdf(
  buffer: Buffer,
  meta?: Partial<Pick<CurriculumModule, "name" | "code" | "acronym" | "cycle" | "level">>
): Promise<CurriculumModule> {
  const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
  return parseCurriculumText(text || "", meta);
}
