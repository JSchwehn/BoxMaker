import { describe, expect, it } from "vitest";
import { fingerPlan, isPin, screwHeights, suggestScrewMargin, validateButtScrew, validateDovetail } from "../src/joint";

describe("fingerPlan", () => {
  it("uses an odd finger count so both ends are pins", () => {
    const result = fingerPlan(112, 12);
    expect(result).toEqual({ ok: true, plan: { count: 9, size: 112 / 9 } });
  });

  it("raises an even round to the next odd count", () => {
    const result = fingerPlan(80, 10);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.plan.count).toBe(9);
  });
});

describe("isPin", () => {
  it("starts stirn boards with a pin and long boards with a socket", () => {
    expect(isPin(0, true)).toBe(true);
    expect(isPin(1, true)).toBe(false);
    expect(isPin(0, false)).toBe(false);
    expect(isPin(1, false)).toBe(true);
  });
});

describe("screw suggestions", () => {
  it("sets the margin to half the wall thickness, rounded to 0.5 mm", () => {
    expect(suggestScrewMargin(8)).toBe(4);
    expect(suggestScrewMargin(12)).toBe(6);
    expect(suggestScrewMargin(9)).toBe(4.5);
  });
});

describe("validateDovetail", () => {
  it("accepts a normal crate and rejects a too-steep wall", () => {
    expect(validateDovetail(8, 112, 12)).toBeNull();
    expect(validateDovetail(8, 112, 0)).toBe("Zinkenbreite muss größer als 0 mm sein.");
    expect(validateDovetail(40, 50, 12)).toBe("Schwalbenschwanz zu spitz für die Wandstärke. Zinkenbreite erhöhen.");
  });
});

describe("validateButtScrew", () => {
  it("rejects a screw thicker than the wall", () => {
    expect(
      validateButtScrew(8, 112, {
        kind: "butt-screw",
        screwCount: 3,
        screwDiameter: 8,
        screwMargin: 16,
      }),
    ).toBe("Schraubendurchmesser muss kleiner als die Wandstärke sein.");
  });
});

describe("screwHeights", () => {
  it("spaces three screws between the margins", () => {
    expect(screwHeights(8, 112, 3, 16)).toEqual([24, 64, 104]);
  });
});
