import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const INDEX_PATH = path.join(ROOT, "data", "catalog", "todofp-index.json");
const OUT_PATH = path.join(ROOT, "data", "curriculum", "db.json");

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function extractParagraphs(xml) {
  const lastIdx = xml.lastIndexOf("<texto>");
  const body = lastIdx !== -1 ? xml.slice(lastIdx) : xml;
  const rawPs = body.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
  return rawPs
    .map((p) =>
      decodeXmlEntities(p.replace(/<[^>]+>/g, " "))
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter(Boolean);
}

function makeAcronym(name, code) {
  const stop = new Set(["de", "del", "la", "las", "el", "los", "y", "a", "en", "para", "por", "con", "su", "sus"]);
  const words = name
    .replace(/[.,;:()]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !stop.has(w.toLowerCase()));
  if (words.length === 0) return `M${code}`;
  return words.slice(0, 3).map((w) => w[0].toUpperCase()).join("");
}

function parseBoeXml(xml, boeId, fallbackLabel) {
  const titleMatch = xml.match(/<titulo>([\s\S]*?)<\/titulo>/i);
  const fullTitle = titleMatch ? decodeXmlEntities(titleMatch[1]).replace(/\s+/g, " ").trim() : "";
  const ps = extractParagraphs(xml);

  let family = "Otras familias";
  let cycleShort = fallbackLabel || "Ciclo Formativo";
  let level = "2GS";

  for (const p of ps.slice(0, 140)) {
    const famM = p.match(/^Familia\s+Profesional:\s*(.+?)\.?$/i);
    if (famM) family = famM[1].trim();
    const denM = p.match(/^Denominaci[oó]n:\s*(.+?)\.?$/i);
    if (denM) cycleShort = denM[1].trim();
    if (/Grado\s+Medio/i.test(p)) level = "2GM";
    if (/Grado\s+Superior/i.test(p)) level = "2GS";
  }

  const prefix = level.endsWith("GM") ? "CFGM" : "CFGS";
  const cycleDisplay = cycleShort.startsWith("CF") ? cycleShort : `${prefix} ${cycleShort}`;

  const competencies = [];
  const objectives = [];
  let section = "none";
  for (const p of ps) {
    if (/^Art[ií]culo\s+\d+\.\s*Competencias\s+profesionales/i.test(p)) {
      section = "comp";
      continue;
    }
    if (/^Art[ií]culo\s+\d+\.\s*Objetivos\s+generales/i.test(p)) {
      section = "obj";
      continue;
    }
    if (/^Art[ií]culo\s+\d+\./i.test(p) || /^ANEXO/i.test(p)) {
      section = "none";
      continue;
    }
    if (section === "comp" && /^[a-zñ]\)\s+/i.test(p)) competencies.push(p);
    if (section === "obj" && /^[a-zñ]\)\s+/i.test(p)) objectives.push(p);
  }

  const modIndices = [];
  for (let i = 0; i < ps.length; i++) {
    if (/^M[oó]dulo\s+Profesional:\s*/i.test(ps[i])) modIndices.push(i);
  }

  const modules = [];
  for (let idx = 0; idx < modIndices.length; idx++) {
    const start = modIndices[idx];
    const end = idx + 1 < modIndices.length ? modIndices[idx + 1] : ps.length;
    const slice = ps.slice(start, end);

    const modName = slice[0].replace(/^M[oó]dulo\s+Profesional:\s*/i, "").replace(/\.$/, "").trim();
    let code = "0000";
    let duration = 120;
    const ras = [];
    const basicContents = [];
    const teachingGuidelines = [];
    let mode = "head";
    let currentRa = null;
    let currentBlock = null;

    for (let j = 1; j < slice.length; j++) {
      const line = slice[j];
      const codeM = line.match(/^C[oó]digo:\s*(\d{4})/i);
      if (codeM) { code = codeM[1]; continue; }
      const durM = line.match(/^Duraci[oó]n:\s*(\d+)\s*horas/i);
      if (durM) { duration = parseInt(durM[1], 10); continue; }
      if (/^Resultados\s+de\s+aprendizaje/i.test(line)) { mode = "ra"; continue; }
      if (/^Contenidos\s+b[aá]sicos/i.test(line)) { mode = "contents"; currentRa = null; continue; }
      if (/^Orientaciones\s+pedag[oó]gicas/i.test(line)) { mode = "orient"; continue; }
      if (/^ANEXO\s+/i.test(line)) break;

      if (mode === "orient" && /l[ií]neas\s+de\s+actuaci[oó]n/i.test(line)) { mode = "lines"; continue; }
      if (mode === "lines") {
        if (/^[–\-•]/.test(line)) {
          const clean = line.replace(/^[–\-•]\s*/, "").trim();
          if (clean) teachingGuidelines.push(clean);
        } else if (teachingGuidelines.length > 0) {
          mode = "orient";
        }
        continue;
      }

      if (mode === "ra") {
        const raM = line.match(/^(\d{1,2})\.\s+(.+)$/);
        const ceM = line.match(/^([a-z])\)\s+(.+)$/);
        if (raM && !/^Criterios\s+de\s+evaluaci[oó]n/i.test(line)) {
          currentRa = { number: parseInt(raM[1], 10), title: raM[2].trim(), ces: [] };
          ras.push(currentRa);
        } else if (ceM && currentRa) {
          currentRa.ces.push({ letter: ceM[1], text: ceM[2].trim() });
        }
      } else if (mode === "contents") {
        if (line.endsWith(":") && !/^[–\-•]/.test(line)) {
          currentBlock = { block: line.slice(0, -1).trim(), items: [] };
          basicContents.push(currentBlock);
        } else if (currentBlock) {
          const item = line.replace(/^[–\-•]\s*/, "").trim();
          if (item) currentBlock.items.push(item);
        }
      }
    }

    if (ras.length === 0) continue;

    const fullModText = slice.join(" ");
    const extractLetters = (segment) => {
      const set = new Set();
      for (const m of segment.matchAll(/\b([a-zñ])\)/gi)) set.add(m[1].toLowerCase());
      return set;
    };
    const objSegMatch = fullModText.match(/objetivos\s+generales\s+([^.;]+?)\s+del\s+ciclo/i);
    const compSegMatch = fullModText.match(/competencias\s+([^.;]+?)\s+del\s+t[ií]tulo/i);
    const objLetters = objSegMatch ? extractLetters(objSegMatch[1]) : null;
    const compLetters = compSegMatch ? extractLetters(compSegMatch[1]) : null;

    const modObjectives =
      objLetters && objLetters.size > 0
        ? objectives.filter((o) => {
            const lm = o.match(/^([a-zñ])\)/i);
            return lm ? objLetters.has(lm[1].toLowerCase()) : false;
          })
        : objectives;
    const modCompetencies =
      compLetters && compLetters.size > 0
        ? competencies.filter((c) => {
            const lm = c.match(/^([a-zñ])\)/i);
            return lm ? compLetters.has(lm[1].toLowerCase()) : false;
          })
        : competencies;

    modules.push({
      id: `boe-${boeId.toLowerCase()}-${code}`,
      family,
      cycleShort: cycleDisplay,
      code,
      acronym: makeAcronym(modName, code),
      name: modName,
      cycle: `${cycleDisplay.toUpperCase()} (DUAL)`,
      level,
      defaultWeeklyHours: Math.max(3, Math.round(duration / 20)),
      defaultCenterHours: duration,
      defaultDualHours: Math.max(20, Math.round(duration * 0.25)),
      competenceUnit: fullTitle,
      competencies: modCompetencies,
      objectives: modObjectives,
      ras,
      basicContents,
      teachingGuidelines,
    });
  }
  return modules;
}

async function main() {
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, "utf-8"));
  const allModules = [];

  for (const entry of index.titles) {
    const url = `https://www.boe.es/diario_boe/xml.php?id=${entry.boeId}`;
    try {
      const res = await fetch(url, { headers: { "User-Agent": "GeneradorPD-Gladiolos/1.0" } });
      if (!res.ok) {
        console.warn(`SKIP ${entry.boeId}: HTTP ${res.status}`);
        continue;
      }
      const xml = await res.text();
      const mods = parseBoeXml(xml, entry.boeId, entry.label);
      allModules.push(...mods);
      console.log(`OK ${entry.boeId} (${entry.label}): ${mods.length} módulos`);
    } catch (err) {
      console.warn(`ERR ${entry.boeId}:`, err.message);
    }
  }

  const families = Array.from(new Set(allModules.map((m) => m.family)));
  const cycles = Array.from(new Set(allModules.map((m) => m.cycleShort)));
  const db = {
    syncedAt: new Date().toISOString(),
    stats: {
      families: families.length,
      cycles: cycles.length,
      modules: allModules.length,
      ras: allModules.reduce((s, m) => s + m.ras.length, 0),
      ces: allModules.reduce((s, m) => s + m.ras.reduce((rs, r) => rs + r.ces.length, 0), 0),
    },
    modules: allModules,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(db, null, 2), "utf-8");
  console.log(`\nGuardado ${OUT_PATH}:`, db.stats);
}

main();
