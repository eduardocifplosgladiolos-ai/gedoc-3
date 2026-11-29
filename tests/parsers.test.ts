import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { extractBoeId, parseBoeXml } from "@/lib/parsers/parse-boe";
import { parseCurriculumText } from "@/lib/parsers/parse-curriculum";
import { parsePreviousPdDocx, parsePreviousPdPdf } from "@/lib/parsers/parse-previous-pd";

describe("Task 3: Previous PD & TodoFP/BOE curriculum parsers", () => {
  it("extracts UTs and CEs from the official base PC.01-POC.02 F1 .docx", async () => {
    const tplPath = path.join(process.cwd(), "templates", "PC01-POC02-F1-base.docx");
    const buf = fs.readFileSync(tplPath);
    const res = await parsePreviousPdDocx(buf);

    expect(res.ok).toBe(true);
    expect(res.units.length).toBe(10);
    expect(res.units.some((u) => u.isDual && u.hours === 83)).toBe(true);
    expect(res.ceAssignments.length).toBe(66);
  });

  it("handles corrupt docx and corrupt pdf gracefully without throwing", async () => {
    const badBuf = Buffer.from("not a real zip or pdf file");
    const resDocx = await parsePreviousPdDocx(badBuf);
    const resPdf = await parsePreviousPdPdf(badBuf);

    expect(resDocx.ok).toBe(false);
    expect(resDocx.error).toBeTruthy();
    expect(resPdf.ok).toBe(false);
    expect(resPdf.error).toBeTruthy();
  });

  it("parses RAs, CEs and basic contents from TodoFP/BOE plain text", () => {
    const sample = `
1. Obtiene modelos de trabajo interpretando técnicas de vaciado.
Criterios de evaluación:
a) Se han seleccionado los materiales de vaciado.
b) Se ha recortado el modelo según protocolo.
2. Aplica normas de prevención de riesgos laborales.
Criterios de evaluación:
a) Se han identificado los riesgos del taller.
b) Se han clasificado los residuos generados.
Contenidos básicos:
Vaciado de impresiones:
– Escayolas dentales.
– Recortado y zocalado.
`;
    const cur = parseCurriculumText(sample, { acronym: "MOD1", code: "0999", name: "Módulo de prueba" });
    expect(cur.ras).toHaveLength(2);
    expect(cur.ras[0].ces).toHaveLength(2);
    expect(cur.ras[1].ces).toHaveLength(2);
    expect(cur.basicContents).toHaveLength(1);
    expect(cur.basicContents[0].items).toHaveLength(2);
  });

  it("extracts BOE ID from URL and parses BOE XML structure cleanly", () => {
    expect(extractBoeId("https://www.boe.es/diario_boe/txt.php?id=BOE-A-2013-13162")).toBe(
      "BOE-A-2013-13162"
    );
    const sampleXml = `
      <documento>
        <metadatos><titulo>Real Decreto 905/2013 por el que se establece el título de Técnico Superior en Ortoprótesis y Productos de Apoyo y se fijan sus enseñanzas mínimas.</titulo></metadatos>
        <texto>
          <p>Denominación: Ortoprótesis y Productos de Apoyo.</p>
          <p>Nivel: Formación Profesional de Grado Superior.</p>
          <p>Familia Profesional: Sanidad.</p>
          <p>Módulo Profesional: Tecnología industrial aplicada.</p>
          <p>Código: 0325</p>
          <p>Resultados de aprendizaje y criterios de evaluación.</p>
          <p>1. Realiza ensayos mecánicos y procedimientos de medida.</p>
          <p>Criterios de evaluación:</p>
          <p>a) Se han descrito principios de estática.</p>
          <p>b) Se han definido ensayos mecánicos.</p>
          <p>Duración: 90 horas.</p>
        </texto>
      </documento>
    `;
    const parsed = parseBoeXml(sampleXml, "BOE-A-2013-13162");
    expect(parsed.ok).toBe(true);
    expect(parsed.family).toBe("Sanidad");
    expect(parsed.modules).toHaveLength(1);
    expect(parsed.modules[0].code).toBe("0325");
    expect(parsed.modules[0].ras[0].ces).toHaveLength(2);
  });
});
