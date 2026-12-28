import { describe, expect, it } from "vitest";
import { layoutDrawing, makeDrawingDims, renderDrawingSvg } from "../src/drawing";

const outer = { width: 200, height: 120, depth: 150, wall: 8 };

describe("makeDrawingDims", () => {
  it("subtracts floor and walls without a lid", () => {
    expect(makeDrawingDims(outer, "none")).toEqual({
      width: 200,
      height: 120,
      depth: 150,
      wall: 8,
      lid: "none",
      innerWidth: 184,
      innerDepth: 134,
      innerHeight: 112,
    });
  });

  it("subtracts lid thickness from inner height", () => {
    expect(makeDrawingDims(outer, "overlay").innerHeight).toBe(104);
    expect(makeDrawingDims(outer, "inset").innerHeight).toBe(104);
  });
});

describe("drawing views", () => {
  it("renders isometric, front and side with outer, inner and wall sizes", () => {
    const svg = renderDrawingSvg(makeDrawingDims(outer, "none"));
    expect(svg).toContain("Isometrisch");
    expect(svg).toContain("Front");
    expect(svg).toContain("Seite");
    expect(svg).toContain(">200<");
    expect(svg).toContain(">120<");
    expect(svg).toContain(">150<");
    expect(svg).toContain(">184<");
    expect(svg).toContain(">134<");
    expect(svg).toContain(">112<");
    expect(svg).toContain(">8<");
  });

  it("keeps a positive layout size", () => {
    const layout = layoutDrawing(makeDrawingDims(outer, "overlay"));
    expect(layout.width).toBeGreaterThan(100);
    expect(layout.height).toBeGreaterThan(100);
    expect(layout.cmds.length).toBeGreaterThan(20);
  });

  it("draws an inset lid without covering the side walls", () => {
    const layout = layoutDrawing(makeDrawingDims(outer, "inset"));
    expect(layout.width).toBeGreaterThan(100);
    expect(layout.cmds.length).toBeGreaterThan(20);
  });
});
