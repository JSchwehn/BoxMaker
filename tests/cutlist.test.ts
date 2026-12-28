import { describe, expect, it } from "vitest";
import { partsForCrate } from "../src/crate";
import { cutListFromParts, panelAreaM2, stripLength } from "../src/cutlist";

const defaults = { width: 200, height: 120, depth: 150, wall: 8 };

describe("cutListFromParts", () => {
  it("groups identical walls and lists finished sizes", () => {
    const result = partsForCrate(defaults);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(cutListFromParts(result.parts)).toEqual([
      { name: "Boden", qty: 1, length: 200, width: 150, thickness: 8, part: "floor" },
      { name: "Links", qty: 1, length: 150, width: 112, thickness: 8, part: "left" },
      { name: "Rechts", qty: 1, length: 150, width: 112, thickness: 8, part: "right" },
      { name: "Vorne", qty: 1, length: 184, width: 112, thickness: 8, part: "front" },
      { name: "Hinten", qty: 1, length: 184, width: 112, thickness: 8, part: "back" },
    ]);
  });

  it("adds a lid row when the crate is closed", () => {
    const result = partsForCrate(defaults, "outer", "overlay");
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(cutListFromParts(result.parts).map((item) => item.name)).toEqual([
      "Boden",
      "Links",
      "Rechts",
      "Vorne",
      "Hinten",
      "Deckel",
    ]);
  });
});

describe("panelAreaM2", () => {
  it("sums length times width of every panel in square meters", () => {
    expect(
      panelAreaM2([{ name: "Boden", qty: 2, length: 1000, width: 500, thickness: 18 }]),
    ).toBe(1);
    expect(panelAreaM2([])).toBe(0);
  });
});

describe("stripLength", () => {
  it("adds kerf between every piece on one strip", () => {
    const result = partsForCrate(defaults);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(stripLength(cutListFromParts(result.parts), 3)).toBe(880);
  });

  it("uses zero kerf as finished length only", () => {
    expect(
      stripLength([{ name: "Boden", qty: 2, length: 100, width: 50, thickness: 8 }], 0),
    ).toBe(200);
  });
});
