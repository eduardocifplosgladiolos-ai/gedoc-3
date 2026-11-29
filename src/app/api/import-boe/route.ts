import { NextResponse } from "next/server";
import { extractBoeId, parseBoeXml } from "@/lib/parsers/parse-boe";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const raw = String(body.urlOrId || "").trim();
    const boeId = extractBoeId(raw);

    if (!boeId) {
      return NextResponse.json(
        {
          ok: false,
          error: "Introduce una URL válida del BOE (ej. https://www.boe.es/diario_boe/txt.php?id=BOE-A-2013-13162) o un código BOE-A-XXXX-XXXXX.",
        },
        { status: 400 }
      );
    }

    const xmlUrl = `https://www.boe.es/diario_boe/xml.php?id=${boeId}`;
    const res = await fetch(xmlUrl, {
      headers: { "User-Agent": "GeneradorPD-CIFPLosGladiolos/1.0" },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `No se pudo descargar ${boeId} desde boe.es (HTTP ${res.status}).` },
        { status: 502 }
      );
    }

    const xml = await res.text();
    const parsed = parseBoeXml(xml, boeId);
    if (!parsed.ok) {
      return NextResponse.json(parsed, { status: 422 });
    }

    return NextResponse.json({
      ok: true,
      boeId,
      family: parsed.family,
      cycleName: parsed.cycleName,
      modules: parsed.modules,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Error de conexión al consultar el BOE." },
      { status: 500 }
    );
  }
}
