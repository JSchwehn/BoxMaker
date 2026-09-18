import { colorForLabel, colorForPart, cssHex } from "./colors";
import type { CutItem } from "./cutlist";

export const SHEET_WIDTH = 2500;
export const SHEET_HEIGHT = 1250;

const EPS = 1e-6;

export type PlacedPiece = {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
};

export type NestResult =
  | {
      ok: true;
      sheet: { width: number; height: number };
      placed: PlacedPiece[];
      cuts: number;
    }
  | { ok: false; error: string };

type Piece = { name: string; a: number; b: number; color: number };

type Shelf = {
  y: number;
  height: number;
  cursorX: number;
  placed: PlacedPiece[];
};

function explode(items: CutItem[]): Piece[] {
  return items.flatMap((item) =>
    Array.from({ length: item.qty }, () => ({
      name: item.name,
      a: item.length,
      b: item.width,
      color: item.part ? colorForPart(item.part) : colorForLabel(item.name),
    })),
  );
}

function almostEqual(left: number, right: number): boolean {
  return Math.abs(left - right) < EPS;
}

function countCuts(shelves: Shelf[]): number {
  const rips = Math.max(0, shelves.length - 1);
  let cross = 0;
  for (const shelf of shelves) {
    cross += Math.max(0, shelf.placed.length - 1);
  }
  return rips + cross;
}

function pack(
  source: Piece[],
  sheetWidth: number,
  sheetHeight: number,
  kerf: number,
): NestResult | null {
  const pieces = [...source].sort((left, right) => {
    const leftMax = Math.max(left.a, left.b);
    const rightMax = Math.max(right.a, right.b);
    if (rightMax !== leftMax) {
      return rightMax - leftMax;
    }
    return Math.min(right.a, right.b) - Math.min(left.a, left.b);
  });

  const shelves: Shelf[] = [];
  let nextY = 0;

  for (const piece of pieces) {
    const options = [
      { width: piece.a, height: piece.b },
      { width: piece.b, height: piece.a },
    ].filter(
      (option) => option.width <= sheetWidth + EPS && option.height <= sheetHeight + EPS,
    );

    if (options.length === 0) {
      return null;
    }

    let chosen: { width: number; height: number; shelf: Shelf | null } | null = null;

    for (const option of options) {
      const shelf = shelves.find(
        (item) =>
          almostEqual(item.height, option.height) &&
          item.cursorX + option.width <= sheetWidth + EPS,
      );
      if (shelf) {
        chosen = { ...option, shelf };
        break;
      }
    }

    if (!chosen) {
      options.sort((left, right) => left.height - right.height);
      for (const option of options) {
        if (nextY + option.height <= sheetHeight + EPS) {
          chosen = { ...option, shelf: null };
          break;
        }
      }
    }

    if (!chosen) {
      return null;
    }

    let shelf = chosen.shelf;
    if (!shelf) {
      shelf = { y: nextY, height: chosen.height, cursorX: 0, placed: [] };
      shelves.push(shelf);
      nextY += chosen.height + kerf;
    }

    shelf.placed.push({
      name: piece.name,
      x: shelf.cursorX,
      y: shelf.y,
      width: chosen.width,
      height: chosen.height,
      color: piece.color,
    });
    shelf.cursorX += chosen.width + kerf;
  }

  return {
    ok: true,
    sheet: { width: sheetWidth, height: sheetHeight },
    placed: shelves.flatMap((shelf) => shelf.placed),
    cuts: countCuts(shelves),
  };
}

export function nestOnSheet(items: CutItem[], kerf: number): NestResult {
  const pieces = explode(items);
  if (pieces.length === 0) {
    return {
      ok: true,
      sheet: { width: SHEET_WIDTH, height: SHEET_HEIGHT },
      placed: [],
      cuts: 0,
    };
  }

  const candidates = [
    pack(pieces, SHEET_WIDTH, SHEET_HEIGHT, kerf),
    pack(pieces, SHEET_HEIGHT, SHEET_WIDTH, kerf),
  ].filter((item): item is Extract<NestResult, { ok: true }> => item !== null);

  if (candidates.length === 0) {
    return {
      ok: false,
      error: "Passt nicht auf eine Multiplexplatte 2500 × 1250 mm.",
    };
  }

  candidates.sort((left, right) => {
    if (left.cuts !== right.cuts) {
      return left.cuts - right.cuts;
    }
    const leftArea = left.sheet.width * left.sheet.height;
    const rightArea = right.sheet.width * right.sheet.height;
    if (leftArea !== rightArea) {
      return leftArea - rightArea;
    }
    return right.sheet.width - left.sheet.width;
  });

  return candidates[0];
}

function formatMm(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

export function renderSheetSvg(result: Extract<NestResult, { ok: true }>): string {
  const { width, height } = result.sheet;
  let usedWidth = 0;
  let usedHeight = 0;
  for (const piece of result.placed) {
    usedWidth = Math.max(usedWidth, piece.x + piece.width);
    usedHeight = Math.max(usedHeight, piece.y + piece.height);
  }
  const pad = 50;
  const viewWidth = Math.min(width, Math.max(usedWidth + pad, 400));
  const viewHeight = Math.min(height, Math.max(usedHeight + pad, 250));

  const parts = result.placed
    .map((piece) => {
      const font = Math.max(12, Math.min(36, Math.min(piece.width, piece.height) / 4));
      const cx = piece.x + piece.width / 2;
      const cy = piece.y + piece.height / 2;
      return `<g>
  <rect x="${piece.x}" y="${piece.y}" width="${piece.width}" height="${piece.height}" fill="${cssHex(piece.color)}" stroke="#2a2e35" stroke-width="3"/>
  <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" font-size="${font}" fill="#1b1d21">${piece.name}
    <tspan x="${cx}" dy="1.15em">${formatMm(piece.width)}×${formatMm(piece.height)}</tspan>
  </text>
</g>`;
    })
    .join("");

  return `<svg viewBox="0 0 ${viewWidth} ${viewHeight}" role="img" aria-label="Zuschnitt Multiplex ${width}×${height} mm">
  <rect width="${width}" height="${height}" fill="#f4efe3" stroke="#6b5c49" stroke-width="6"/>
  ${parts}
</svg>`;
}
