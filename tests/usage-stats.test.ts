import fs from "fs";
import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";
import { getTotalExports, getUsageStats, incrementUsageStat } from "@/lib/usage-stats";

describe("Anonymous usage stats counter", () => {
  it("increments visits and export counters cleanly in local file storage without personal data", async () => {
    const tmpFile = path.join(os.tmpdir(), `gedoc3-stats-${Date.now()}.json`);
    try {
      await incrementUsageStat("visit", tmpFile);
      await incrementUsageStat("visit", tmpFile);
      await incrementUsageStat("odt", tmpFile);
      await incrementUsageStat("docx", tmpFile);
      const stats = await incrementUsageStat("mbz", tmpFile);

      expect(stats).toEqual({ visits: 2, odt: 1, docx: 1, mbz: 1 });
      expect(getTotalExports(stats)).toBe(3);

      const loaded = await getUsageStats(tmpFile);
      expect(loaded).toEqual(stats);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});
