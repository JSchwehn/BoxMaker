import { describe, expect, it } from "vitest";
// @ts-expect-error Node fs types are not in this tsconfig
import { readFileSync } from "fs";
import { standardCameraPose } from "../src/camera";

describe("standardCameraPose", () => {
  it("places the camera on a 3/4 view looking at the crate center", () => {
    const pose = standardCameraPose({ x: 0, y: 10, z: 0 }, 100, 50);
    expect(pose.target).toEqual({ x: 0, y: 10, z: 0 });
    expect(pose.position.x).toBeCloseTo(pose.position.z);
    expect(pose.position.x).toBeGreaterThan(0);
    expect(pose.position.y).toBeGreaterThan(10);
  });
});

describe("Standardansicht overlay", () => {
  it("keeps the viewport absolutely filled so the canvas has height", () => {
    const css = readFileSync("src/style.css", "utf8");
    expect(css).toMatch(/#viewport\s*\{[^}]*position:\s*absolute/);
    expect(css).not.toMatch(/#viewport\s*\{[^}]*position:\s*relative/);
    expect(css).toMatch(/#viewport\s+#reset-view\s*\{[^}]*position:\s*absolute/);
  });
});
