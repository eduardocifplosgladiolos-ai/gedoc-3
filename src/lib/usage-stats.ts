import fs from "fs";
import path from "path";

export type UsageEvent = "visit" | "odt" | "docx" | "mbz";

export interface UsageStats {
  visits: number;
  odt: number;
  docx: number;
  mbz: number;
}

const REDIS_HASH_KEY = "gedoc3:usage_stats";
const LOCAL_STATS_PATH = path.join(process.cwd(), "data", "stats", "usage.json");

const FIELD_MAP: Record<UsageEvent, keyof UsageStats> = {
  visit: "visits",
  odt: "odt",
  docx: "docx",
  mbz: "mbz",
};

const globalMemoryStats: UsageStats = { visits: 0, odt: 0, docx: 0, mbz: 0 };

function getRedisCreds(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

function normalizeStats(raw: Partial<Record<keyof UsageStats, unknown>>): UsageStats {
  return {
    visits: Math.max(0, Number(raw.visits) || 0),
    odt: Math.max(0, Number(raw.odt) || 0),
    docx: Math.max(0, Number(raw.docx) || 0),
    mbz: Math.max(0, Number(raw.mbz) || 0),
  };
}

function readLocalStatsFile(filePath = LOCAL_STATS_PATH): UsageStats {
  try {
    if (!fs.existsSync(filePath)) return { ...globalMemoryStats };
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as Partial<UsageStats>;
    return normalizeStats(parsed);
  } catch {
    return { ...globalMemoryStats };
  }
}

function writeLocalStatsFile(stats: UsageStats, filePath = LOCAL_STATS_PATH): void {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(stats, null, 2), "utf8");
  } catch {
    // Vercel serverless filesystem can be read-only; fallback to memory silently
  }
}

async function redisCommand(
  creds: { url: string; token: string },
  command: (string | number)[]
): Promise<unknown> {
  const res = await fetch(creds.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis REST error ${res.status}`);
  }
  const data = (await res.json()) as { result?: unknown };
  return data.result;
}

function parseHgetallResult(result: unknown): UsageStats {
  const out: Partial<Record<keyof UsageStats, unknown>> = {};
  if (Array.isArray(result)) {
    for (let i = 0; i + 1 < result.length; i += 2) {
      const k = String(result[i]) as keyof UsageStats;
      out[k] = result[i + 1];
    }
  } else if (result && typeof result === "object") {
    Object.assign(out, result);
  }
  return normalizeStats(out);
}

/**
 * Reads purely anonymous aggregate counts (visits, odt, docx, mbz).
 */
export async function getUsageStats(localPath = LOCAL_STATS_PATH): Promise<UsageStats> {
  const creds = getRedisCreds();
  if (creds) {
    try {
      const res = await redisCommand(creds, ["HGETALL", REDIS_HASH_KEY]);
      return parseHgetallResult(res);
    } catch {
      // Fallback below
    }
  }
  return readLocalStatsFile(localPath);
}

/**
 * Atomically increments one anonymous usage counter by +1 and returns the updated totals.
 */
export async function incrementUsageStat(
  event: UsageEvent,
  localPath = LOCAL_STATS_PATH
): Promise<UsageStats> {
  const field = FIELD_MAP[event];
  const creds = getRedisCreds();
  if (creds) {
    try {
      await redisCommand(creds, ["HINCRBY", REDIS_HASH_KEY, field, 1]);
      const res = await redisCommand(creds, ["HGETALL", REDIS_HASH_KEY]);
      return parseHgetallResult(res);
    } catch {
      // Fallback below
    }
  }

  const current = readLocalStatsFile(localPath);
  const next: UsageStats = {
    ...current,
    [field]: current[field] + 1,
  };
  Object.assign(globalMemoryStats, next);
  writeLocalStatsFile(next, localPath);
  return next;
}

export function getTotalExports(stats: UsageStats): number {
  return stats.odt + stats.docx + stats.mbz;
}
