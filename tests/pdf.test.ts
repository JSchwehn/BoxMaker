import { describe, expect, it } from "vitest";
import { partsForCrate } from "../src/crate";
import { cutListFromParts, nestItemsFromParts } from "../src/cutlist";
import { defaultJoint } from "../src/joint";
import { nestOnSheet } from "../src/nest";
import { createCutPdf, jointLabel, pdfFilename } from "../src/pdf";

describe("pdf export", () => {
  it("names the file from the box size", () => {
    expect(pdfFilename(200, 120, 150)).toBe("boxmaker-200x120x150.pdf");
  });

  it("describes each joint type", () => {
    expect(jointLabel(defaultJoint)).toContain("Stumpf mit Schrauben");
    expect(jointLabel({ kind: "box", fingerWidth: 12 })).toContain("Fingerzinken");
    expect(jointLabel({ kind: "dovetail", pinWidth: 12 })).toContain("Schwalbenschwanz");
  });

  it("writes a PDF with cut list and sketch", () => {
    const crate = partsForCrate({ width: 200, height: 120, depth: 150, wall: 8 });
    expect(crate.ok).toBe(true);
    if (!crate.ok) {
      return;
    }
    const items = cutListFromParts(crate.parts);
    const nest = nestOnSheet(nestItemsFromParts(crate.parts), 3);
    const pdf = createCutPdf({
      filename: pdfFilename(200, 120, 150),
      measure: "outer",
      lid: "none",
      width: 200,
      height: 120,
      depth: 150,
      wall: 8,
      kerf: 3,
      joint: defaultJoint,
      items,
      nest,
    });
    const bytes = new Uint8Array(pdf.output("arraybuffer"));
    expect(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])).toBe("%PDF");
    expect(bytes.length).toBeGreaterThan(1000);
    expect(pdf.getNumberOfPages()).toBe(2);
  });
});
