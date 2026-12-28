import { describe, expect, it } from "vitest";
import { partsForCrate } from "../src/crate";
import { nestItemsFromParts } from "../src/cutlist";
import { nestOnSheet, SHEET_HEIGHT, SHEET_WIDTH } from "../src/nest";

const defaults = { width: 200, height: 120, depth: 150, wall: 8 };

describe("nestOnSheet", () => {
  it("places every default panel on a 2500×1250 sheet", () => {
    const crate = partsForCrate(defaults);
    expect(crate.ok).toBe(true);
    if (!crate.ok) {
      return;
    }
    const nested = nestOnSheet(nestItemsFromParts(crate.parts), 3);
    expect(nested.ok).toBe(true);
    if (!nested.ok) {
      return;
    }
    expect(nested.placed).toHaveLength(5);
    expect([SHEET_WIDTH, SHEET_HEIGHT]).toContain(nested.sheet.width);
    expect([SHEET_WIDTH, SHEET_HEIGHT]).toContain(nested.sheet.height);
    expect(nested.cuts).toBeGreaterThanOrEqual(0);
  });

  it("groups same-height parts on one strip and inserts kerf", () => {
    const nested = nestOnSheet(
      [
        { name: "A", qty: 2, length: 100, width: 50, thickness: 8 },
        { name: "B", qty: 1, length: 80, width: 50, thickness: 8 },
      ],
      3,
    );
    expect(nested.ok).toBe(true);
    if (!nested.ok) {
      return;
    }
    const strip = nested.placed.filter((piece) => piece.height === 50);
    expect(strip).toHaveLength(3);
    const sorted = [...strip].sort((left, right) => left.x - right.x);
    expect(sorted[1].x).toBe(sorted[0].x + sorted[0].width + 3);
    expect(nested.cuts).toBe(2);
  });

  it("rejects a panel larger than the sheet", () => {
    const nested = nestOnSheet(
      [{ name: "Riesig", qty: 1, length: 3000, width: 2000, thickness: 8 }],
      3,
    );
    expect(nested.ok).toBe(false);
  });
});
