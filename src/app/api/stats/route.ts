import { NextResponse } from "next/server";
import {
  getTotalExports,
  getUsageStats,
  incrementUsageStat,
  type UsageEvent,
} from "@/lib/usage-stats";

const VALID_EVENTS = new Set<UsageEvent>(["visit", "odt", "docx", "mbz"]);

export async function GET() {
  const stats = await getUsageStats();
  return NextResponse.json(
    { ok: true, stats, totalExports: getTotalExports(stats) },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { event?: string };
    const event = body.event as UsageEvent | undefined;
    if (!event || !VALID_EVENTS.has(event)) {
      return NextResponse.json(
        { ok: false, error: "Evento de contador inválido." },
        { status: 400 }
      );
    }
    const stats = await incrementUsageStat(event);
    return NextResponse.json(
      { ok: true, stats, totalExports: getTotalExports(stats) },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    const stats = await getUsageStats();
    return NextResponse.json(
      { ok: true, stats, totalExports: getTotalExports(stats) },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }
}
