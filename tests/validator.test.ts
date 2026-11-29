import { describe, expect, it } from "vitest";
import { getCalendar, getCurriculumById } from "@/lib/catalog";
import { createEmptyDraft, createPresetDraft, validateDraft } from "@/lib/validator";

describe("Task 2: Real-time traceability & calendar validator", () => {
  const calendar = getCalendar();

  it("validates RSA preset with 100% weight, 85/15 split, and 66/66 CEs", () => {
    const draft = createPresetDraft("rsa-0857");
    const curriculum = getCurriculumById("rsa-0857")!;
    const res = validateDraft(draft, curriculum, calendar);

    expect(res.isValid).toBe(true);
    expect(res.totalWeight).toBe(100);
    expect(res.centerWeight).toBe(85);
    expect(res.dualWeight).toBe(15);
    expect(res.totalCenterHours).toBe(140);
    expect(res.totalDualHours).toBe(83);
    expect(res.examTotal).toBe(43);
    expect(res.activitiesTotal).toBe(23);
    expect(res.notebookTotal).toBe(19);
    expect(res.coveredCes).toBe(66);
    expect(res.totalCes).toBe(66);
    expect(res.orphanCes).toHaveLength(0);
    expect(res.duplicateCes).toHaveLength(0);
  });

  it("validates RTE preset with 100% weight, 85/15 split, and 58/58 CEs", () => {
    const draft = createPresetDraft("rte-0854");
    const curriculum = getCurriculumById("rte-0854")!;
    const res = validateDraft(draft, curriculum, calendar);

    expect(res.isValid).toBe(true);
    expect(res.totalWeight).toBe(100);
    expect(res.centerWeight).toBe(85);
    expect(res.dualWeight).toBe(15);
    expect(res.coveredCes).toBe(58);
    expect(res.totalCes).toBe(58);
  });

  it("flags 102% weight overflow and internal AE mismatch", () => {
    const draft = createPresetDraft("rsa-0857");
    draft.units[0].weight = 7; // +2% overflow, and AE sum stays 5%
    const res = validateDraft(draft, getCurriculumById("rsa-0857")!, calendar);

    expect(res.isValid).toBe(false);
    expect(res.totalWeight).toBe(102);
    expect(res.unitMismatches).toHaveLength(1);
    expect(res.errors.some((e) => e.includes("102%"))).toBe(true);
  });

  it("detects orphan CEs and duplicate CEs between center and DUAL", () => {
    const draft = createPresetDraft("rsa-0857");
    // Remove RA1-a -> orphan
    draft.ceAssignments = draft.ceAssignments.filter(
      (a) => !(a.raNumber === 1 && a.ceLetter === "a")
    );
    // Duplicate RA2-f into ut-3 as well as ut-10
    draft.ceAssignments.push({ raNumber: 2, ceLetter: "f", unitId: "ut-3", activityGroup: "AE2" });

    const res = validateDraft(draft, getCurriculumById("rsa-0857")!, calendar);
    expect(res.isValid).toBe(false);
    expect(res.orphanCes).toEqual([{ raNumber: 1, ceLetter: "a" }]);
    expect(res.duplicateCes).toEqual([{ raNumber: 2, ceLetter: "f" }]);
  });

  it("warns when assigned hours in a block exceed real calendar capacity", () => {
    const draft = createPresetDraft("rsa-0857");
    draft.units.find((u) => u.number === 7)!.hours = 40; // 3ª eval has ~25h at 8h/week
    const res = validateDraft(draft, getCurriculumById("rsa-0857")!, calendar);

    expect(res.warnings.length).toBeGreaterThan(0);
    expect(res.warnings[0]).toContain("3ª Evaluación");
  });

  it("createEmptyDraft generates 1 UT per RA with equal weights summing 100% and full CE coverage", () => {
    const cur = getCurriculumById("rsa-0857")!;
    const draft = createEmptyDraft(cur);
    const res = validateDraft(draft, cur, calendar);

    expect(draft.units).toHaveLength(cur.ras.length);
    expect(draft.units.map((u) => u.weight)).toEqual([13, 13, 13, 13, 12, 12, 12, 12]);
    expect(draft.units[0].concepts.length).toBeGreaterThan(0);
    expect(res.totalWeight).toBe(100);
    expect(res.coveredCes).toBe(66);
    expect(res.orphanCes).toHaveLength(0);
    expect(res.isValid).toBe(true);
  });
});
