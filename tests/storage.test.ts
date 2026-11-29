import { describe, expect, it } from "vitest";
import { parseDraftJson } from "@/lib/storage";
import { createPresetDraft } from "@/lib/validator";

describe("Task 5: Local JSON draft storage & validation", () => {
  it("round-trips a valid PdDraft JSON cleanly", () => {
    const draft = createPresetDraft("rsa-0857");
    const res = parseDraftJson(JSON.stringify(draft));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.draft.moduleId).toBe("rsa-0857");
      expect(res.draft.units).toHaveLength(10);
    }
  });

  it("rejects corrupt or malformed JSON gracefully without throwing", () => {
    expect(parseDraftJson("{broken json").ok).toBe(false);
    expect(parseDraftJson(JSON.stringify({ hello: "world" })).ok).toBe(false);
  });
});
