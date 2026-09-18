import { describe, expect, it } from "vitest";
import { colorForLabel, colorForPart, partColors } from "../src/colors";

describe("part colors", () => {
  it("gives every crate side its own color", () => {
    const colors = [
      colorForPart("floor"),
      colorForPart("lid"),
      colorForPart("left"),
      colorForPart("right"),
      colorForPart("front"),
      colorForPart("back"),
    ];
    expect(new Set(colors).size).toBe(6);
    expect(Object.keys(partColors)).toHaveLength(6);
  });

  it("maps cut-list labels to the matching side color", () => {
    expect(colorForLabel("Links")).toBe(colorForPart("left"));
    expect(colorForLabel("Boden")).toBe(colorForPart("floor"));
  });
});
