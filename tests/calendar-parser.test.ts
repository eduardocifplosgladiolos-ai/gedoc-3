import { describe, expect, it } from "vitest";
import { getCalendar } from "@/lib/catalog";
import { parseCalendarText } from "@/lib/parsers/parse-calendar-pdf";

const SAMPLE_GLADIOLOS_27_28 = `
PRESENCIAL CALENDARIO ESCOLAR CURSO 27-28
Sept. Presentaciones: 16 y 17
Dic. 1ª Evaluación todos los grupos: 15 y 16 Entrega notas: 17
Febrero FEOE grupos de 2º GM y GS del 7 feb. al 28 de abril (45 días)
Marzo 2ª Evaluación todos los grupos: 15 y 16. Entrega notas: 17
Abril Pérdidas de evaluación contínua 1º GM y GS: del 24 al 28
Mayo FEOE grupos de 1º GM y GS del 2 mayo al 14 de junio (30 días)
Pérdidas de evaluación contínua 2º GS: del 15 al 19
Evaluación final de ciclo 2º GS: 24. Entrega notas: 25
Junio Pérdidas evaluación contínua 2º GM: del 5 al 9
Evaluación final de ciclo 2º GM: 16 y 19. Evaluación final 1º GM Y 1º GS: 16 y 19.
`;

describe("School calendar PDF parser", () => {
  it("extracts school year, FEOE dates, evaluation dates and loss of continuous eval", () => {
    const res = parseCalendarText(SAMPLE_GLADIOLOS_27_28, getCalendar());
    expect(res.ok).toBe(true);
    expect(res.schoolYear).toBe("2027-2028");
    expect(res.calendar?.levels["2GS"].feoeDays).toBe(45);
    expect(res.calendar?.levels["2GS"].feoeRange).toContain("7 feb 2028 - 28 de abril 2028");
    expect(res.calendar?.levels["1GS"].feoeDays).toBe(30);
    expect(res.calendar?.levels["2GS"].lossContinuousEvalWeek).toBe("15 al 19 de mayo de 2028");
    expect(res.calendar?.levels["2GS"].finalEvalDate).toBe("24 de mayo de 2028");
    expect(res.calendar?.levels["1GM"].finalEvalDate).toBe("16 y 19 de junio de 2028");
  });

  it("handles scanned/empty PDFs gracefully without throwing", () => {
    const res = parseCalendarText("   ", getCalendar());
    expect(res.ok).toBe(false);
    expect(res.error).toContain("imagen escaneada");
  });
});
