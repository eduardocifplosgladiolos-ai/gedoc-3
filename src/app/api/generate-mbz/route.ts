import { NextResponse } from "next/server";
import { getCalendar, getCurriculumById } from "@/lib/catalog";
import { generateMoodleMbz } from "@/lib/moodle/generate-moodle-mbz";
import { incrementUsageStat } from "@/lib/usage-stats";
import type { PdDraft } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const draft = body.draft as PdDraft | undefined;
    if (!draft || !draft.moduleId || !Array.isArray(draft.units)) {
      return NextResponse.json(
        { ok: false, error: "Borrador de programación inválido." },
        { status: 400 }
      );
    }

    const curriculum = draft.customCurriculum || getCurriculumById(draft.moduleId);
    if (!curriculum) {
      return NextResponse.json(
        { ok: false, error: "No se encontró el currículo del módulo seleccionado." },
        { status: 404 }
      );
    }

    const buffer = await generateMoodleMbz(draft, curriculum, getCalendar());
    await incrementUsageStat("mbz").catch(() => {});
    const filename = `${curriculum.acronym}_AulaMoodle_${draft.schoolYear}.mbz`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error generando el paquete .mbz" },
      { status: 500 }
    );
  }
}
