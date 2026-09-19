export type Vec3 = { x: number; y: number; z: number };

export function standardCameraPose(center: Vec3, maxDim: number, fovDeg: number): { position: Vec3; target: Vec3 } {
  const dist = maxDim / (2 * Math.tan((fovDeg * Math.PI) / 360));
  return {
    position: {
      x: center.x + dist * 0.85,
      y: center.y + dist * 0.65,
      z: center.z + dist * 0.85,
    },
    target: { x: center.x, y: center.y, z: center.z },
  };
}
