import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { getCalendar, getCenterDefaults, getCurriculumById } from "@/lib/catalog";
import { generatePdDocx } from "@/lib/docx/generate-pd-docx";
import { generatePdOdt } from "@/lib/odt/generate-pd-odt";
import {
  buildGenericTemplate,
  getDefaultSectionText,
  parseGenericTemplateJson,
  PD_SECTIONS,
} from "@/lib/pd-sections";
import { createPresetDraft, validateDraft } from "@/lib/validator";

describe("Live PD sections editor & reusable generic templates", () => {
  it("covers all 14 official sections classified cleanly into generic and module-specific", () => {
    expect(PD_SECTIONS.length).toBe(14);
    const generics = PD_SECTIONS.filter((s) => s.scope === "generic").map((s) => s.number);
    expect(generics).toEqual([4, 5, 6, 7, 12, 13]);
  });

  it("applies sectionOverrides to both ODT and DOCX exports", async () => {
    const draft = createPresetDraft("rsa-0857");
    draft.sectionOverrides = {
      4: "Adaptación personalizada de prueba en vivo.\n\n5.1 Criterio propio",
      12: "Nota personalizada de Educación en Valores.",
    };
    const cur = getCurriculumById("rsa-0857")!;
    const cal = getCalendar();
    const center = getCenterDefaults();

    const odtZip = await JSZip.loadAsync(await generatePdOdt(draft, cur, cal, center));
    const odtContent = await odtZip.file("content.xml")!.async("string");
    expect(odtContent).toContain("Adaptación personalizada de prueba en vivo.");
    expect(odtContent).toContain("Nota personalizada de Educación en Valores.");

    const docxZip = await JSZip.loadAsync(await generatePdDocx(draft, cur, cal, center));
    const docxXml = await docxZip.file("word/document.xml")!.async("string");
    expect(docxXml).toContain("Adaptación personalizada de prueba en vivo.");
    expect(docxXml).toContain("Nota personalizada de Educación en Valores.");
  });

  it("exports and imports generic templates without touching module-specific overrides", () => {
    const draft = createPresetDraft("rsa-0857");
    draft.sectionOverrides = {
      1: "Texto específico del módulo 1",
      4: "Texto genérico de adaptaciones",
      7: "Texto genérico de valoración",
    };

    const tpl = buildGenericTemplate(draft, "Plantilla Departamento");
    expect(tpl.genericOverrides[4]).toBe("Texto genérico de adaptaciones");
    expect(tpl.genericOverrides[7]).toBe("Texto genérico de valoración");
    expect(tpl.genericOverrides[1]).toBeUndefined();

    const parsed = parseGenericTemplateJson(JSON.stringify(tpl));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.template.name).toBe("Plantilla Departamento");
      expect(parsed.template.genericOverrides[4]).toBe("Texto genérico de adaptaciones");
    }

    const cur = getCurriculumById("rsa-0857")!;
    const val = validateDraft(draft, cur, getCalendar());
    expect(getDefaultSectionText(6, draft, cur, getCalendar(), getCenterDefaults(), val)).toContain(
      "6.1 Condiciones de acceso"
    );
  });
});
