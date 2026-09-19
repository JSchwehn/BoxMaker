export const storageKey = "boxmaker";

export type SavedCrate = {
  measure: "inner" | "outer";
  width: number;
  height: number;
  depth: number;
  wall: number;
  lid: boolean;
  joint: "butt-screw" | "box" | "dovetail";
  screwCount: number;
  screwDiameter: number;
  screwMargin: number;
  fingerWidth: number;
  kerf: number;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseSavedCrate(raw: string | null): SavedCrate | null {
  if (!raw) {
    return null;
  }

  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) {
      return null;
    }
    const crate = data as Record<string, unknown>;
    if (crate.measure !== "inner" && crate.measure !== "outer") {
      return null;
    }
    if (crate.joint !== "butt-screw" && crate.joint !== "box" && crate.joint !== "dovetail") {
      return null;
    }
    if (typeof crate.lid !== "boolean") {
      return null;
    }
    if (
      !isFiniteNumber(crate.width) ||
      !isFiniteNumber(crate.height) ||
      !isFiniteNumber(crate.depth) ||
      !isFiniteNumber(crate.wall) ||
      !isFiniteNumber(crate.screwCount) ||
      !isFiniteNumber(crate.screwDiameter) ||
      !isFiniteNumber(crate.screwMargin) ||
      !isFiniteNumber(crate.fingerWidth) ||
      !isFiniteNumber(crate.kerf)
    ) {
      return null;
    }
    return {
      measure: crate.measure,
      width: crate.width,
      height: crate.height,
      depth: crate.depth,
      wall: crate.wall,
      lid: crate.lid,
      joint: crate.joint,
      screwCount: crate.screwCount,
      screwDiameter: crate.screwDiameter,
      screwMargin: crate.screwMargin,
      fingerWidth: crate.fingerWidth,
      kerf: crate.kerf,
    };
  } catch {
    return null;
  }
}

export function stringifySavedCrate(crate: SavedCrate): string {
  return JSON.stringify(crate);
}

export function isCrateDirty(current: SavedCrate, baseline: SavedCrate): boolean {
  return stringifySavedCrate(current) !== stringifySavedCrate(baseline);
}
