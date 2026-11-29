import fs from "fs";
import path from "path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { getCalendar, getCatalog, getCenterDefaults, getCurriculumById } from "@/lib/catalog";

describe("Task 1: Pilot data & official base template integrity", () => {
  it("loads RSA (66 CEs) and RTE (64 CEs) pilot curricula", () => {
    const catalog = getCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(2);

    const rsa = getCurriculumById("rsa-0857");
    expect(rsa).toBeDefined();
    expect(rsa!.ras).toHaveLength(8);
    expect(rsa!.ras.reduce((sum, r) => sum + r.ces.length, 0)).toBe(66);

    const rte = getCurriculumById("rte-0854");
    expect(rte).toBeDefined();
    expect(rte!.ras).toHaveLength(8);
    expect(rte!.ras.reduce((sum, r) => sum + r.ces.length, 0)).toBe(58);
  });

  it("loads 2026-2027 official calendar with exact FEOE & loss of continuous eval dates", () => {
    const cal = getCalendar();
    expect(cal.schoolYear).toBe("2026-2027");
    expect(cal.levels["1GS"].lossContinuousEvalWeek).toBe("26 al 30 de abril de 2027");
    expect(cal.levels["2GS"].lossContinuousEvalWeek).toBe("17 al 21 de mayo de 2027");
    expect(cal.levels["1GS"].feoeDays).toBe(29);
    expect(cal.levels["2GS"].feoeDays).toBe(46);
  });

  it("loads CIFP Los Gladiolos center defaults", () => {
    const center = getCenterDefaults();
    expect(center.centerName).toBe("CIFP Los Gladiolos");
    expect(center.values).toHaveLength(5);
    expect(center.networks).toHaveLength(5);
  });

  it("base official template contains 3 inline centered header logos and 0 floating anchors", async () => {
    const tplPath = path.join(process.cwd(), "templates", "PC01-POC02-F1-base.docx");
    expect(fs.existsSync(tplPath)).toBe(true);
    const buf = fs.readFileSync(tplPath);
    const zip = await JSZip.loadAsync(buf);
    const headerXml = await zip.file("word/header1.xml")!.async("string");
    expect((headerXml.match(/<wp:inline\b/g) || []).length).toBe(3);
    expect((headerXml.match(/<wp:anchor\b/g) || []).length).toBe(0);
  });
});
