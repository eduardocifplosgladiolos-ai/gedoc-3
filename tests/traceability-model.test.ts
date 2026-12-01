import { describe, expect, it } from "vitest";
import { getCalendar, getCurriculumById } from "@/lib/catalog";
import { buildTraceabilityModel } from "@/lib/traceability-model";
import { createPresetDraft, validateDraft } from "@/lib/validator";

describe("Traceability model builder (Sankey, Matrix & Audit Tree)", () => {
  it("computes proportional RA->UT links, instruments, and evaluation totals summing 100%", () => {
    const draft = createPresetDraft("rsa-0857");
    const cur = getCurriculumById("rsa-0857")!;
    const cal = getCalendar();
    const validation = validateDraft(draft, cur, cal);
    const model = buildTraceabilityModel(cur, draft.units, draft.ceAssignments, validation);

    expect(model.sortedUnits.length).toBe(10);
    expect(model.links.length).toBe(12);
    expect(model.instruments.reduce((s, i) => s + i.weight, 0)).toBe(100);
    expect(model.evalSummaries.reduce((s, e) => s + e.weight, 0)).toBe(100);
    expect(Array.from(model.unitBreakdowns.values()).every((b) => !b.isMismatch)).toBe(true);
  });

  it("flags instrument weight mismatch inside unitBreakdowns", () => {
    const draft = createPresetDraft("rsa-0857");
    draft.units[1].examWeight = 1; // breaks ut-1 (10% vs 6%)
    const cur = getCurriculumById("rsa-0857")!;
    const validation = validateDraft(draft, cur, getCalendar());
    const model = buildTraceabilityModel(cur, draft.units, draft.ceAssignments, validation);

    expect(model.unitBreakdowns.get("ut-1")?.isMismatch).toBe(true);
  });
});
