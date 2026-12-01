import { NextResponse } from "next/server";
import { getCalendar, getCenterDefaults, getCurriculumById } from "@/lib/catalog";
import { generatePdDocx } from "@/lib/docx/generate-pd-docx";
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

    const buffer = await generatePdDocx(
      draft,
      curriculum,
      draft.customCalendar || getCalendar(),
      getCenterDefaults()
    );

    await incrementUsageStat("docx").catch(() => {});

    const filename = `${curriculum.acronym}_PD_${draft.schoolYear}.docx`;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error generando el documento .docx" },
      { status: 500 }
    );
  }
}
