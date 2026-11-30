import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { getCalendar, getCenterDefaults, getCurriculumById } from "@/lib/catalog";
import { generatePdDocx } from "@/lib/docx/generate-pd-docx";
import { createPresetDraft } from "@/lib/validator";

describe("Task 4: Official PC.01-POC.02 F1 DOCX generator", () => {
  it("generates RSA .docx preserving 3 inline header logos, Arial font, and exact 100% totals", async () => {
    const draft = createPresetDraft("rsa-0857");
    const cur = getCurriculumById("rsa-0857")!;
    const buf = await generatePdDocx(draft, cur, getCalendar(), getCenterDefaults());

    const zip = await JSZip.loadAsync(buf);
    const headerXml = await zip.file("word/header1.xml")!.async("string");
    const docXml = await zip.file("word/document.xml")!.async("string");

    expect((headerXml.match(/<wp:inline\b/g) || []).length).toBe(3);
    expect((headerXml.match(/<wp:anchor\b/g) || []).length).toBe(0);
    expect(headerXml).toContain('w:val="14"');
    expect(docXml).toContain('<w:hyperlink w:anchor="sec_1"');
    expect(docXml).toContain("PAGEREF sec_14 \\h");
    expect(docXml).toContain('<w:bookmarkStart w:id="14" w:name="sec_14"/>');
    expect(docXml).toContain('<w:jc w:val="both"/>');
    expect(zip.file("word/media/val-1.png")).toBeTruthy();
    expect(zip.file("word/media/red-innovas.png")).toBeTruthy();
    expect(docXml).toContain('w:ascii="Arial"');
    expect(docXml).toContain("17 al 21 de mayo de 2027");
    expect(docXml).toContain("140 h centro + 83 h DUAL");
    expect(docXml).toContain("43%");
    expect(docXml).toContain("UT: 10");
  });

  it("generates RTE .docx with 1º GS dates, key modules and dynamic 9-UT table", async () => {
    const draft = createPresetDraft("rte-0854");
    const cur = getCurriculumById("rte-0854")!;
    const buf = await generatePdDocx(draft, cur, getCalendar(), getCenterDefaults());

    const zip = await JSZip.loadAsync(buf);
    const docXml = await zip.file("word/document.xml")!.async("string");

    expect(docXml).toContain("26 al 30 de abril de 2027");
    expect(docXml).toContain("Prótesis completas");
    expect(docXml).toContain("110 h centro + 43 h DUAL");
    expect(docXml).toContain("UT: 9");
  });
});
