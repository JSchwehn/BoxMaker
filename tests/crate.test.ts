import { describe, expect, it } from "vitest";
import { partsForCrate, toOuterDims } from "../src/crate";

const defaults = { width: 200, height: 120, depth: 150, wall: 8 };

function partByName(name: string) {
  const result = partsForCrate(defaults);
  if (!result.ok) {
    throw new Error(result.error);
  }
  const part = result.parts.find((item) => item.name === name);
  if (!part) {
    throw new Error(`missing part ${name}`);
  }
  return part;
}

describe("partsForCrate", () => {
  it("builds five parts for default dimensions", () => {
    const result = partsForCrate(defaults);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.parts.map((part) => part.name)).toEqual([
      "floor",
      "left",
      "right",
      "front",
      "back",
    ]);
  });

  it("sizes and places the floor on y = 0", () => {
    expect(partByName("floor")).toEqual({
      name: "floor",
      size: { x: 200, y: 8, z: 150 },
      position: { x: 0, y: 4, z: 0 },
    });
  });

  it("places end walls across the full depth", () => {
    expect(partByName("left")).toEqual({
      name: "left",
      size: { x: 8, y: 112, z: 150 },
      position: { x: -96, y: 64, z: 0 },
    });
    expect(partByName("right")).toEqual({
      name: "right",
      size: { x: 8, y: 112, z: 150 },
      position: { x: 96, y: 64, z: 0 },
    });
  });

  it("places long walls between the end walls", () => {
    expect(partByName("front")).toEqual({
      name: "front",
      size: { x: 184, y: 112, z: 8 },
      position: { x: 0, y: 64, z: 71 },
    });
    expect(partByName("back")).toEqual({
      name: "back",
      size: { x: 184, y: 112, z: 8 },
      position: { x: 0, y: 64, z: -71 },
    });
  });

  it("rejects a wall that fills the width", () => {
    const result = partsForCrate({ ...defaults, wall: 100 });
    expect(result).toEqual({
      ok: false,
      error: "Wandstärke zu groß für die Außenmaße.",
    });
  });

  it("rejects a wall that fills the depth", () => {
    const result = partsForCrate({ width: 200, height: 120, depth: 16, wall: 8 });
    expect(result.ok).toBe(false);
  });

  it("rejects a wall as thick as the height", () => {
    const result = partsForCrate({ ...defaults, wall: 120 });
    expect(result.ok).toBe(false);
  });

  it("rejects zero and negative sizes", () => {
    expect(partsForCrate({ ...defaults, width: 0 }).ok).toBe(false);
    expect(partsForCrate({ ...defaults, wall: -1 }).ok).toBe(false);
  });
});

describe("toOuterDims", () => {
  it("keeps outer dimensions unchanged", () => {
    expect(toOuterDims(defaults, "outer")).toEqual(defaults);
    expect(toOuterDims(defaults, "outer", "overlay")).toEqual(defaults);
  });

  it("adds wall thickness to inner width, depth and height", () => {
    expect(
      toOuterDims({ width: 184, height: 112, depth: 134, wall: 8 }, "inner"),
    ).toEqual(defaults);
  });

  it("adds floor and lid thickness to inner height when lid is on", () => {
    expect(
      toOuterDims({ width: 184, height: 104, depth: 134, wall: 8 }, "inner", "overlay"),
    ).toEqual(defaults);
  });
});

describe("partsForCrate with inner measures", () => {
  it("matches the outer crate for equivalent inner sizes", () => {
    const outer = partsForCrate(defaults, "outer");
    const inner = partsForCrate({ width: 184, height: 112, depth: 134, wall: 8 }, "inner");
    expect(inner).toEqual(outer);
  });
});

describe("partsForCrate with lid", () => {
  it("adds a lid on top and shortens the walls", () => {
    const result = partsForCrate(defaults, "outer", "overlay");
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.parts.map((part) => part.name)).toEqual([
      "floor",
      "left",
      "right",
      "front",
      "back",
      "lid",
    ]);
    expect(result.parts.find((part) => part.name === "left")).toEqual({
      name: "left",
      size: { x: 8, y: 104, z: 150 },
      position: { x: -96, y: 60, z: 0 },
    });
    expect(result.parts.find((part) => part.name === "lid")).toEqual({
      name: "lid",
      size: { x: 200, y: 8, z: 150 },
      position: { x: 0, y: 116, z: 0 },
    });
  });

  it("matches inner sizes plus lid to the same outer crate", () => {
    const outer = partsForCrate(defaults, "outer", "overlay");
    const inner = partsForCrate(
      { width: 184, height: 104, depth: 134, wall: 8 },
      "inner",
      "overlay",
    );
    expect(inner).toEqual(outer);
  });

  it("rejects a wall that leaves no cavity under the lid", () => {
    const result = partsForCrate({ width: 200, height: 16, depth: 150, wall: 8 }, "outer", "overlay");
    expect(result.ok).toBe(false);
  });

  it("drops the lid between the side walls and keeps them full height", () => {
    const result = partsForCrate(defaults, "outer", "inset");
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.parts.find((part) => part.name === "left")).toEqual({
      name: "left",
      size: { x: 8, y: 112, z: 150 },
      position: { x: -96, y: 64, z: 0 },
    });
    expect(result.parts.find((part) => part.name === "front")?.size.y).toBe(104);
    expect(result.parts.find((part) => part.name === "lid")).toEqual({
      name: "lid",
      size: { x: 184, y: 8, z: 150 },
      position: { x: 0, y: 116, z: 0 },
    });
  });
});

describe("partsForCrate joints", () => {
  it("places 12 screws for three screws on four corners", () => {
    const result = partsForCrate(defaults);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.fasteners).toHaveLength(12);
  });

  it("makes long walls full width for a box joint", () => {
    const result = partsForCrate(defaults, "outer", "none", { kind: "box", fingerWidth: 12 });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.parts.find((part) => part.name === "front")?.size.x).toBe(200);
    expect(result.solids.length).toBeGreaterThan(result.parts.length);
    expect(result.fasteners).toHaveLength(0);
  });

  it("cuts full-width walls and flared dovetail teeth", () => {
    const result = partsForCrate(defaults, "outer", "none", { kind: "dovetail", pinWidth: 12 });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.parts.find((part) => part.name === "front")?.size.x).toBe(200);
    expect(result.fasteners).toHaveLength(0);
    const teeth = result.solids.filter((part) => part.extrude);
    expect(teeth.length).toBeGreaterThan(0);
    const tail = teeth.find((part) => part.name === "front");
    expect(tail?.extrude?.points).toBeDefined();
    const xs = tail!.extrude!.points.map((point) => point.x);
    expect(Math.min(...xs)).toBe(-100);
    const atOuter = tail!.extrude!.points.filter((point) => point.x === -100).map((point) => point.y);
    const atInner = tail!.extrude!.points.filter((point) => point.x === -92).map((point) => point.y);
    expect(Math.max(...atOuter) - Math.min(...atOuter)).toBeGreaterThan(Math.max(...atInner) - Math.min(...atInner));
  });

  it("keeps the top and bottom outer edges straight with half pins", () => {
    const result = partsForCrate(defaults, "outer", "none", { kind: "dovetail", pinWidth: 12 });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const leftFront = result.solids.filter(
      (part) => part.name === "left" && part.extrude && part.position.z === 150 / 2 - 8,
    );
    const ys = leftFront.flatMap((part) => part.extrude!.points.map((point) => point.y));
    expect(Math.min(...ys)).toBe(8);
    expect(Math.max(...ys)).toBe(120);
    const bottom = leftFront.find((part) => part.extrude!.points.some((point) => point.y === 8));
    const top = leftFront.find((part) => part.extrude!.points.some((point) => point.y === 120));
    expect(bottom).toBeDefined();
    expect(top).toBeDefined();
    const bottomOuter = bottom!.extrude!.points.filter((point) => point.x === -100);
    const bottomInner = bottom!.extrude!.points.filter((point) => point.x === -92);
    expect(Math.min(...bottomOuter.map((point) => point.y))).toBe(8);
    expect(Math.min(...bottomInner.map((point) => point.y))).toBe(8);
    const topOuter = top!.extrude!.points.filter((point) => point.x === -100);
    const topInner = top!.extrude!.points.filter((point) => point.x === -92);
    expect(Math.max(...topOuter.map((point) => point.y))).toBe(120);
    expect(Math.max(...topInner.map((point) => point.y))).toBe(120);
  });
});
