import { NextResponse } from "next/server";
import { parseCurriculumPdf, parseCurriculumText } from "@/lib/parsers/parse-curriculum";
import type { CourseLevel } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const meta = {
        name: String(formData.get("name") || "").trim() || undefined,
        code: String(formData.get("code") || "").trim() || undefined,
        acronym: String(formData.get("acronym") || "").trim() || undefined,
        cycle: String(formData.get("cycle") || "").trim() || undefined,
        level: (String(formData.get("level") || "2GS") as CourseLevel) || "2GS",
      };

      if (file instanceof File && file.name.toLowerCase().endsWith(".pdf")) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const curriculum = await parseCurriculumPdf(buffer, meta);
        if (curriculum.ras.length === 0) {
          return NextResponse.json(
            { ok: false, error: "No se detectaron Resultados de Aprendizaje ni Criterios de Evaluación en el PDF." },
            { status: 422 }
          );
        }
        return NextResponse.json({ ok: true, curriculum });
      }
    }

    const body = await request.json();
    const rawText = String(body.text || "");
    const curriculum = parseCurriculumText(rawText, body.meta);
    if (curriculum.ras.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No se detectaron Resultados de Aprendizaje (formato «1. ...» y «a) ...») en el texto." },
        { status: 422 }
      );
    }
    return NextResponse.json({ ok: true, curriculum });
  } catch {
    return NextResponse.json(
      { ok: false, error: "No se pudo importar el currículo oficial." },
      { status: 500 }
    );
  }
}
