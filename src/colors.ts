import type { CratePartName } from "./crate";

export const partColors: Record<CratePartName, number> = {
  floor: 0xd2b48c,
  lid: 0xf0e0c8,
  left: 0x3d7ebd,
  right: 0xc44b4b,
  front: 0x4a9a5b,
  back: 0xd4a017,
};

const labelColors: Record<string, number> = {
  Boden: partColors.floor,
  Deckel: partColors.lid,
  Seitenwand: partColors.left,
  Längswand: partColors.front,
  Links: partColors.left,
  Rechts: partColors.right,
  Vorne: partColors.front,
  Hinten: partColors.back,
};

export function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

export function colorForPart(name: CratePartName): number {
  return partColors[name];
}

export function colorForLabel(name: string): number {
  return labelColors[name] ?? 0xcfd5de;
}
