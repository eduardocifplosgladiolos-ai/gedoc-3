import { NextResponse } from "next/server";
import { getCalendar } from "@/lib/catalog";
import { parseCalendarPdf } from "@/lib/parsers/parse-calendar-pdf";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Sube un archivo PDF con el calendario escolar del curso." },
        { status: 400 }
      );
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json(
        { ok: false, error: "Formato no válido: el calendario escolar debe estar en formato .pdf." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const parsed = await parseCalendarPdf(buffer, getCalendar());
    return NextResponse.json(parsed, { status: parsed.ok ? 200 : 422 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Error procesando el PDF del calendario escolar.",
      },
      { status: 500 }
    );
  }
}
