export function escXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface POpts {
  bold?: boolean;
  italic?: boolean;
  sizePt?: number; // e.g. 10 -> w:sz val="20"
  align?: "left" | "center" | "right" | "both";
  pageBreakBefore?: boolean;
  keepWithNext?: boolean;
  spaceBefore?: number; // twips
  spaceAfter?: number; // twips
  color?: string;
}

export function pXml(text: string, opts: POpts = {}): string {
  const sz = Math.round((opts.sizePt ?? 10) * 2);
  const pPrParts: string[] = [];
  if (opts.pageBreakBefore) pPrParts.push("<w:pageBreakBefore/>");
  if (opts.keepWithNext) pPrParts.push("<w:keepNext/>");
  if (opts.align) pPrParts.push(`<w:jc w:val="${opts.align}"/>`);
  const before = opts.spaceBefore ?? 40;
  const after = opts.spaceAfter ?? 80;
  pPrParts.push(`<w:spacing w:before="${before}" w:after="${after}"/>`);

  const rPrParts: string[] = [
    `<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/>`,
    `<w:sz w:val="${sz}"/>`,
    `<w:szCs w:val="${sz}"/>`,
  ];
  if (opts.bold) rPrParts.push("<w:b/>");
  if (opts.italic) rPrParts.push("<w:i/>");
  if (opts.color) rPrParts.push(`<w:color w:val="${opts.color}"/>`);

  return `<w:p><w:pPr>${pPrParts.join("")}</w:pPr><w:r><w:rPr>${rPrParts.join("")}</w:rPr><w:t xml:space="preserve">${escXml(text)}</w:t></w:r></w:p>`;
}

export function bulletXml(text: string, sizePt = 10): string {
  return pXml(`•  ${text}`, { sizePt, spaceBefore: 20, spaceAfter: 60 });
}

export interface CellDef {
  lines: string[];
  bold?: boolean;
  align?: "left" | "center" | "right";
  shading?: string; // hex e.g. 'EAF0F6'
  colSpan?: number;
  sizePt?: number;
}

export function tableXml(rows: CellDef[][], colWidthsDxa?: number[]): string {
  const tblPr = `<w:tblPr>
    <w:tblW w:w="9360" w:type="dxa"/>
    <w:tblBorders>
      <w:top w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
      <w:left w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
      <w:bottom w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
      <w:right w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
      <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
    </w:tblBorders>
    <w:tblCellMar>
      <w:top w:w="70" w:type="dxa"/>
      <w:left w:w="100" w:type="dxa"/>
      <w:bottom w:w="70" w:type="dxa"/>
      <w:right w:w="100" w:type="dxa"/>
    </w:tblCellMar>
  </w:tblPr>`;

  const gridXml = colWidthsDxa
    ? `<w:tblGrid>${colWidthsDxa.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>`
    : "";

  const rowsXml = rows
    .map((cells) => {
      const cellsXml = cells
        .map((c) => {
          const tcPrParts: string[] = [`<w:vAlign w:val="center"/>`];
          if (c.colSpan && c.colSpan > 1) {
            tcPrParts.push(`<w:gridSpan w:val="${c.colSpan}"/>`);
          }
          if (c.shading) {
            tcPrParts.push(`<w:shd w:val="clear" w:color="auto" w:fill="${c.shading}"/>`);
          }
          const lines = c.lines.length > 0 ? c.lines : [""];
          const ps = lines
            .map((line) =>
              pXml(line, {
                bold: c.bold,
                align: c.align ?? "left",
                sizePt: c.sizePt ?? 9,
                spaceBefore: 20,
                spaceAfter: 20,
              })
            )
            .join("");
          return `<w:tc><w:tcPr>${tcPrParts.join("")}</w:tcPr>${ps}</w:tc>`;
        })
        .join("");
      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cellsXml}</w:tr>`;
    })
    .join("");

  return `<w:tbl>${tblPr}${gridXml}${rowsXml}</w:tbl>`;
}
