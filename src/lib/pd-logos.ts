import fs from "fs";
import path from "path";

export interface LogoAsset {
  key: string;
  filename: string;
  widthCm: number;
  heightCm: number;
  buffer: Buffer | null;
}

const VALUE_SPECS: Omit<LogoAsset, "buffer">[] = [
  { key: "val1", filename: "val-1.png", widthCm: 0.85, heightCm: 0.85 },
  { key: "val2", filename: "val-2.png", widthCm: 0.85, heightCm: 0.85 },
  { key: "val3", filename: "val-3.png", widthCm: 0.85, heightCm: 0.85 },
  { key: "val4", filename: "val-4.png", widthCm: 0.95, heightCm: 0.84 },
  { key: "val5", filename: "val-5.png", widthCm: 0.85, heightCm: 0.85 },
];

function readLogoBuffer(filename: string): Buffer | null {
  const fullPath = path.join(process.cwd(), "data", "assets", "logos", filename);
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath) : null;
}

/**
 * Loads the official icons for Section 12 (Values) and Section 13 (RED InnovAS).
 */
export function loadSection12And13Logos(): {
  values: LogoAsset[];
  redInnovas: LogoAsset;
} {
  return {
    values: VALUE_SPECS.map((s) => ({ ...s, buffer: readLogoBuffer(s.filename) })),
    redInnovas: {
      key: "redInnovas",
      filename: "red-innovas.png",
      widthCm: 1.35,
      heightCm: 1.2,
      buffer: readLogoBuffer("red-innovas.png"),
    },
  };
}
