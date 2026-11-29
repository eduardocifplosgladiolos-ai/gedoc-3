import { NextResponse } from "next/server";
import { parsePreviousPdDocx, parsePreviousPdPdf } from "@/lib/parsers/parse-previous-pd";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "No se recibió ningún archivo." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const name = file.name.toLowerCase();

    if (name.endsWith(".docx")) {
      const result = await parsePreviousPdDocx(buffer);
      return NextResponse.json(result, { status: result.ok ? 200 : 422 });
    }
    if (name.endsWith(".pdf")) {
      const result = await parsePreviousPdPdf(buffer);
      return NextResponse.json(result, { status: result.ok ? 200 : 422 });
    }

    return NextResponse.json(
      { ok: false, error: "Formato no compatible. Sube un archivo .docx o .pdf de la plantilla oficial." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Error inesperado al procesar el archivo." },
      { status: 500 }
    );
  }
}
