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
  outlineLevel?: number; // 0 = Heading 1
  bookmarkId?: number;
  bookmarkName?: string;
  rawInnerXml?: string;
}

export function pXml(text: string, opts: POpts = {}): string {
  const sz = Math.round((opts.sizePt ?? 10) * 2);
  const pPrParts: string[] = [];
  if (opts.pageBreakBefore) pPrParts.push("<w:pageBreakBefore/>");
  if (opts.keepWithNext) pPrParts.push("<w:keepNext/>");
  if (opts.outlineLevel !== undefined) pPrParts.push(`<w:outlineLvl w:val="${opts.outlineLevel}"/>`);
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

  const inner =
    opts.rawInnerXml ??
    `<w:r><w:rPr>${rPrParts.join("")}</w:rPr><w:t xml:space="preserve">${escXml(text)}</w:t></w:r>`;

  const bmStart =
    opts.bookmarkId !== undefined && opts.bookmarkName
      ? `<w:bookmarkStart w:id="${opts.bookmarkId}" w:name="${escXml(opts.bookmarkName)}"/>`
      : "";
  const bmEnd =
    opts.bookmarkId !== undefined && opts.bookmarkName
      ? `<w:bookmarkEnd w:id="${opts.bookmarkId}"/>`
      : "";

  return `<w:p><w:pPr>${pPrParts.join("")}</w:pPr>${bmStart}${inner}${bmEnd}</w:p>`;
}

export function tocHyperlinkRunXml(label: string, anchor: string, bold = false, sizePt = 9): string {
  const sz = Math.round(sizePt * 2);
  const rPr = `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>${bold ? "<w:b/>" : ""}</w:rPr>`;
  return `<w:hyperlink w:anchor="${escXml(anchor)}" w:history="1"><w:r>${rPr}<w:t xml:space="preserve">${escXml(label)}</w:t></w:r></w:hyperlink>`;
}

export function inlineImageRunXml(
  rId: string,
  widthCm: number,
  heightCm: number,
  docPrId: number,
  name: string
): string {
  const cx = Math.round(widthCm * 360000);
  const cy = Math.round(heightCm * 360000);
  return (
    `<w:r><w:drawing>` +
    `<wp:inline distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${docPrId}" name="${escXml(name)}"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${escXml(name)}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${escXml(rId)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
  );
}

export function tocPageRefXml(anchor: string, fallbackPage: string, sizePt = 9): string {
  const sz = Math.round(sizePt * 2);
  const rPr = `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:b/></w:rPr>`;
  return (
    `<w:hyperlink w:anchor="${escXml(anchor)}" w:history="1">` +
    `<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>` +
    `<w:r>${rPr}<w:instrText xml:space="preserve"> PAGEREF ${escXml(anchor)} \\h </w:instrText></w:r>` +
    `<w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>` +
    `<w:r>${rPr}<w:t>${escXml(fallbackPage)}</w:t></w:r>` +
    `<w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>` +
    `</w:hyperlink>`
  );
}

export function bulletXml(text: string, sizePt = 10): string {
  return pXml(`•  ${text}`, { sizePt, align: "both", spaceBefore: 20, spaceAfter: 60 });
}

export interface CellDef {
  lines: string[];
  rawInnerXmlLines?: string[];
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
          const ps =
            c.rawInnerXmlLines && c.rawInnerXmlLines.length > 0
              ? c.rawInnerXmlLines
                  .map((raw) =>
                    pXml("", {
                      bold: c.bold,
                      align: c.align ?? "center",
                      sizePt: c.sizePt ?? 9,
                      spaceBefore: 20,
                      spaceAfter: 20,
                      rawInnerXml: raw,
                    })
                  )
                  .join("")
              : lines
                  .map((line) =>
                    pXml(line, {
                      bold: c.bold,
                      align: c.align ?? "center",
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
