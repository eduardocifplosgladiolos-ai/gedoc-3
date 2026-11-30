import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { getCalendar, getCenterDefaults, getCurriculumById } from "@/lib/catalog";
import { generatePdOdt } from "@/lib/odt/generate-pd-odt";
import { createPresetDraft } from "@/lib/validator";

describe("LibreOffice ODT generator & custom evaluation instruments", () => {
  it("generates a valid .odt with uncompressed mimetype, 3 header logos, Arial font and custom instruments", async () => {
    const draft = createPresetDraft("rsa-0857");
    draft.units[1].evaluationItems = [
      { id: "e1", label: "Prueba práctica de taller", weight: 6 },
      { id: "e2", label: "Rúbrica de producto", weight: 4 },
    ];
    const cur = getCurriculumById("rsa-0857")!;
    const buf = await generatePdOdt(draft, cur, getCalendar(), getCenterDefaults());

    const zip = await JSZip.loadAsync(buf);
    const mimetype = await zip.file("mimetype")!.async("string");
    const stylesXml = await zip.file("styles.xml")!.async("string");
    const contentXml = await zip.file("content.xml")!.async("string");

    expect(mimetype).toBe("application/vnd.oasis.opendocument.text");
    expect(zip.file("Pictures/logo1.png")).toBeTruthy();
    expect(zip.file("Pictures/logo2.png")).toBeTruthy();
    expect(zip.file("Pictures/logo3.jpg")).toBeTruthy();
    expect(zip.file("Pictures/val-1.png")).toBeTruthy();
    expect(zip.file("Pictures/val-5.png")).toBeTruthy();
    expect(zip.file("Pictures/red-innovas.png")).toBeTruthy();
    expect(stylesXml).toContain("PC.01-POC.02");
    expect(stylesXml).toContain('fo:font-size="7pt"');
    expect(stylesXml).toContain('style:column-width="9.2cm"');
    expect(stylesXml).toContain("Pie_Oficial");
    expect(stylesXml).toContain(`Curso: ${draft.schoolYear}`);
    expect(contentXml).toContain('xlink:href="#sec_1"');
    expect(contentXml).toContain('<text:bookmark-ref text:reference-format="page" text:ref-name="sec_14"');
    expect(contentXml).toContain('<text:bookmark-start text:name="sec_14"/>');
    expect(contentXml).toContain('fo:text-align="justify"');
    expect(contentXml).toContain('style:vertical-align="middle"');
    expect(contentXml).toContain("Prueba práctica de taller (6%)");
    expect(contentXml).toContain("Rúbrica de producto (4%)");
    expect(contentXml).toContain("TABLA DE PESOS: RA / UT (%) / AE");
    expect(contentXml).toContain('style:font-name="Arial"');
  });
});
