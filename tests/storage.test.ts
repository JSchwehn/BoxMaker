import { describe, expect, it } from "vitest";
import { parseSavedCrate, stringifySavedCrate, isCrateDirty, type SavedCrate } from "../src/storage";

const sample: SavedCrate = {
  measure: "inner",
  width: 180,
  height: 90,
  depth: 110,
  wall: 12,
  lid: "overlay",
  joint: "box",
  screwCount: 2,
  screwDiameter: 4,
  screwMargin: 6,
  fingerWidth: 10,
  kerf: 2.5,
};

describe("saved crate", () => {
  it("round-trips a complete crate", () => {
    expect(parseSavedCrate(stringifySavedCrate(sample))).toEqual(sample);
  });

  it("rejects missing or broken data", () => {
    expect(parseSavedCrate(null)).toBeNull();
    expect(parseSavedCrate("{")).toBeNull();
    expect(parseSavedCrate("{}")).toBeNull();
    expect(parseSavedCrate(JSON.stringify({ ...sample, measure: "side" }))).toBeNull();
    expect(parseSavedCrate(JSON.stringify({ ...sample, width: "200" }))).toBeNull();
  });

  it("reads the old boolean lid flag", () => {
    expect(parseSavedCrate(JSON.stringify({ ...sample, lid: true }))?.lid).toBe("overlay");
    expect(parseSavedCrate(JSON.stringify({ ...sample, lid: false }))?.lid).toBe("none");
  });

  it("flags a crate as dirty when a field changes", () => {
    expect(isCrateDirty(sample, sample)).toBe(false);
    expect(isCrateDirty({ ...sample, width: 200 }, sample)).toBe(true);
  });
});
