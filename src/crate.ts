import {
  defaultJoint,
  dovetailOffset,
  fingerPlan,
  isPin,
  screwHeights,
  validateButtScrew,
  validateDovetail,
  type Joint,
} from "./joint";

export type MeasureMode = "outer" | "inner";

export type LidKind = "none" | "overlay" | "inset";

export type CrateDims = {
  width: number;
  height: number;
  depth: number;
  wall: number;
};

export function toOuterDims(dims: CrateDims, mode: MeasureMode, lid: LidKind = "none"): CrateDims {
  if (mode === "outer") {
    return dims;
  }

  const closed = lid !== "none";
  return {
    width: dims.width + 2 * dims.wall,
    depth: dims.depth + 2 * dims.wall,
    height: dims.height + dims.wall + (closed ? dims.wall : 0),
    wall: dims.wall,
  };
}

export type CratePartName = "floor" | "left" | "right" | "front" | "back" | "lid";

export type CratePart = {
  name: CratePartName;
  size: { x: number; y: number; z: number };
  position: { x: number; y: number; z: number };
  extrude?: { points: { x: number; y: number }[]; depth: number };
};

export type Fastener = {
  position: { x: number; y: number; z: number };
  radius: number;
  length: number;
  axis: "x" | "y" | "z";
};

export type CrateResult =
  | { ok: true; parts: CratePart[]; solids: CratePart[]; fasteners: Fastener[] }
  | { ok: false; error: string };

function boxFingers(args: {
  name: CratePartName;
  startWithPin: boolean;
  count: number;
  fingerH: number;
  wallBottom: number;
  wall: number;
  wallHeight: number;
  wallY: number;
  axis: "left-right" | "front-back";
  x: number;
  z: number;
  span: number;
}): CratePart[] {
  const { name, count, fingerH, wallBottom, wall, wallHeight, wallY, axis, x, z, span } = args;
  const solids: CratePart[] = [];
  const centerSpan = span - 2 * wall;

  if (axis === "left-right") {
    solids.push({
      name,
      size: { x: wall, y: wallHeight, z: centerSpan },
      position: { x, y: wallY, z: 0 },
    });
  } else {
    solids.push({
      name,
      size: { x: centerSpan, y: wallHeight, z: wall },
      position: { x: 0, y: wallY, z },
    });
  }

  const endA = axis === "left-right" ? span / 2 - wall / 2 : -(span / 2 - wall / 2);
  const endB = axis === "left-right" ? -(span / 2 - wall / 2) : span / 2 - wall / 2;

  for (let index = 0; index < count; index += 1) {
    if (!isPin(index, args.startWithPin)) {
      continue;
    }
    const y = wallBottom + fingerH * index + fingerH / 2;
    const finger = { x: wall, y: fingerH, z: wall };
    if (axis === "left-right") {
      solids.push({ name, size: finger, position: { x, y, z: endA } });
      solids.push({ name, size: finger, position: { x, y, z: endB } });
    } else {
      solids.push({ name, size: finger, position: { x: endA, y, z } });
      solids.push({ name, size: finger, position: { x: endB, y, z } });
    }
  }

  return solids;
}

function dovetailTrapezoid(
  y0: number,
  y1: number,
  xOuter: number,
  xInner: number,
  offset: number,
  wideAtOuter: boolean,
  lockLow: boolean,
  lockHigh: boolean,
): { x: number; y: number }[] {
  const outer0 = lockLow ? y0 : wideAtOuter ? y0 - offset : y0 + offset;
  const inner0 = lockLow ? y0 : wideAtOuter ? y0 + offset : y0 - offset;
  const outer1 = lockHigh ? y1 : wideAtOuter ? y1 + offset : y1 - offset;
  const inner1 = lockHigh ? y1 : wideAtOuter ? y1 - offset : y1 + offset;
  if (xOuter < xInner) {
    return [
      { x: xOuter, y: outer0 },
      { x: xInner, y: inner0 },
      { x: xInner, y: inner1 },
      { x: xOuter, y: outer1 },
    ];
  }
  return [
    { x: xInner, y: inner0 },
    { x: xOuter, y: outer0 },
    { x: xOuter, y: outer1 },
    { x: xInner, y: inner1 },
  ];
}

function dovetailTeeth(args: {
  tailName: CratePartName;
  count: number;
  fingerH: number;
  wallBottom: number;
  wall: number;
  width: number;
  zStart: number;
}): CratePart[] {
  const { tailName, count, fingerH, wallBottom, wall, width, zStart } = args;
  const offset = dovetailOffset(wall);
  const solids: CratePart[] = [];
  const ends = [
    { xOuter: -width / 2, xInner: -width / 2 + wall, pinName: "left" as const },
    { xOuter: width / 2, xInner: width / 2 - wall, pinName: "right" as const },
  ];

  for (let index = 0; index < count; index += 1) {
    const y0 = wallBottom + fingerH * index;
    const y1 = y0 + fingerH;
    const pin = isPin(index, true);
    const lockLow = index === 0;
    const lockHigh = index === count - 1;
    for (const end of ends) {
      solids.push({
        name: pin ? end.pinName : tailName,
        size: { x: wall, y: fingerH, z: wall },
        position: { x: 0, y: 0, z: zStart },
        extrude: {
          points: dovetailTrapezoid(y0, y1, end.xOuter, end.xInner, offset, !pin, lockLow, lockHigh),
          depth: wall,
        },
      });
    }
  }

  return solids;
}

function buttScrews(
  width: number,
  depth: number,
  wall: number,
  wallBottom: number,
  wallHeight: number,
  joint: Extract<Joint, { kind: "butt-screw" }>,
): Fastener[] {
  const ys = screwHeights(wallBottom, wallHeight, joint.screwCount, joint.screwMargin);
  const length = wall * 2;
  const radius = joint.screwDiameter / 2;
  const leftX = -(width / 2 - wall);
  const rightX = width / 2 - wall;
  const frontZ = depth / 2 - wall / 2;
  const backZ = -(depth / 2 - wall / 2);
  const fasteners: Fastener[] = [];

  for (const y of ys) {
    fasteners.push(
      { position: { x: leftX, y, z: frontZ }, radius, length, axis: "x" },
      { position: { x: leftX, y, z: backZ }, radius, length, axis: "x" },
      { position: { x: rightX, y, z: frontZ }, radius, length, axis: "x" },
      { position: { x: rightX, y, z: backZ }, radius, length, axis: "x" },
    );
  }

  return fasteners;
}

export function partsForCrate(
  dims: CrateDims,
  mode: MeasureMode = "outer",
  lid: LidKind = "none",
  joint: Joint = defaultJoint,
): CrateResult {
  const { width, height, depth, wall } = toOuterDims(dims, mode, lid);

  if (!(width > 0 && height > 0 && depth > 0 && wall > 0)) {
    return { ok: false, error: "Alle Maße müssen größer als 0 mm sein." };
  }

  const closed = lid !== "none";
  const minHeight = closed ? 2 * wall : wall;
  if (!(2 * wall < width && 2 * wall < depth && minHeight < height)) {
    return { ok: false, error: "Wandstärke zu groß für die Außenmaße." };
  }

  const endHeight = height - wall - (closed ? wall : 0);
  const sideHeight = height - wall - (lid === "overlay" ? wall : 0);
  const endY = wall + endHeight / 2;
  const sideY = wall + sideHeight / 2;
  const wallHeight = endHeight;
  const wallY = endY;
  const wallBottom = wall;
  const innerWidth = width - 2 * wall;
  const leftX = -(width / 2 - wall / 2);
  const rightX = width / 2 - wall / 2;
  const frontZ = depth / 2 - wall / 2;
  const backZ = -(depth / 2 - wall / 2);

  const floor: CratePart = {
    name: "floor",
    size: { x: width, y: wall, z: depth },
    position: { x: 0, y: wall / 2, z: 0 },
  };
  const lidPart: CratePart | null =
    lid === "none"
      ? null
      : {
          name: "lid",
          size: { x: lid === "inset" ? innerWidth : width, y: wall, z: depth },
          position: { x: 0, y: height - wall / 2, z: 0 },
        };
  const sideCaps: CratePart[] =
    lid === "inset"
      ? [
          {
            name: "left",
            size: { x: wall, y: wall, z: depth },
            position: { x: leftX, y: height - wall / 2, z: 0 },
          },
          {
            name: "right",
            size: { x: wall, y: wall, z: depth },
            position: { x: rightX, y: height - wall / 2, z: 0 },
          },
        ]
      : [];

  if (joint.kind === "box" || joint.kind === "dovetail") {
    const pinWidth = joint.kind === "box" ? joint.fingerWidth : joint.pinWidth;
    if (joint.kind === "dovetail") {
      const dovetailError = validateDovetail(wall, wallHeight, pinWidth);
      if (dovetailError) {
        return { ok: false, error: dovetailError };
      }
    }
    const plan = fingerPlan(wallHeight, pinWidth);
    if (!plan.ok) {
      return plan;
    }

    const left: CratePart = {
      name: "left",
      size: { x: wall, y: sideHeight, z: depth },
      position: { x: leftX, y: sideY, z: 0 },
    };
    const right: CratePart = {
      name: "right",
      size: { x: wall, y: sideHeight, z: depth },
      position: { x: rightX, y: sideY, z: 0 },
    };
    const front: CratePart = {
      name: "front",
      size: { x: width, y: endHeight, z: wall },
      position: { x: 0, y: endY, z: frontZ },
    };
    const back: CratePart = {
      name: "back",
      size: { x: width, y: endHeight, z: wall },
      position: { x: 0, y: endY, z: backZ },
    };

    const parts = [floor, left, right, front, back];
    if (lidPart) {
      parts.push(lidPart);
    }

    const solids =
      joint.kind === "dovetail"
        ? [
            floor,
            {
              name: "left" as const,
              size: { x: wall, y: wallHeight, z: depth - 2 * wall },
              position: { x: leftX, y: wallY, z: 0 },
            },
            {
              name: "right" as const,
              size: { x: wall, y: wallHeight, z: depth - 2 * wall },
              position: { x: rightX, y: wallY, z: 0 },
            },
            {
              name: "front" as const,
              size: { x: width - 2 * wall, y: wallHeight, z: wall },
              position: { x: 0, y: wallY, z: frontZ },
            },
            {
              name: "back" as const,
              size: { x: width - 2 * wall, y: wallHeight, z: wall },
              position: { x: 0, y: wallY, z: backZ },
            },
            ...dovetailTeeth({
              tailName: "front",
              count: plan.plan.count,
              fingerH: plan.plan.size,
              wallBottom,
              wall,
              width,
              zStart: depth / 2 - wall,
            }),
            ...dovetailTeeth({
              tailName: "back",
              count: plan.plan.count,
              fingerH: plan.plan.size,
              wallBottom,
              wall,
              width,
              zStart: -(depth / 2),
            }),
          ]
        : [
            floor,
            ...boxFingers({
              name: "left",
              startWithPin: true,
              count: plan.plan.count,
              fingerH: plan.plan.size,
              wallBottom,
              wall,
              wallHeight,
              wallY,
              axis: "left-right",
              x: leftX,
              z: 0,
              span: depth,
            }),
            ...boxFingers({
              name: "right",
              startWithPin: true,
              count: plan.plan.count,
              fingerH: plan.plan.size,
              wallBottom,
              wall,
              wallHeight,
              wallY,
              axis: "left-right",
              x: rightX,
              z: 0,
              span: depth,
            }),
            ...boxFingers({
              name: "front",
              startWithPin: false,
              count: plan.plan.count,
              fingerH: plan.plan.size,
              wallBottom,
              wall,
              wallHeight,
              wallY,
              axis: "front-back",
              x: 0,
              z: frontZ,
              span: width,
            }),
            ...boxFingers({
              name: "back",
              startWithPin: false,
              count: plan.plan.count,
              fingerH: plan.plan.size,
              wallBottom,
              wall,
              wallHeight,
              wallY,
              axis: "front-back",
              x: 0,
              z: backZ,
              span: width,
            }),
          ];
    solids.push(...sideCaps);
    if (lidPart) {
      solids.push(lidPart);
    }

    return { ok: true, parts, solids, fasteners: [] };
  }

  const screwError = validateButtScrew(wall, wallHeight, joint);
  if (screwError) {
    return { ok: false, error: screwError };
  }

  const left: CratePart = {
    name: "left",
    size: { x: wall, y: sideHeight, z: depth },
    position: { x: leftX, y: sideY, z: 0 },
  };
  const right: CratePart = {
    name: "right",
    size: { x: wall, y: sideHeight, z: depth },
    position: { x: rightX, y: sideY, z: 0 },
  };
  const front: CratePart = {
    name: "front",
    size: { x: innerWidth, y: endHeight, z: wall },
    position: { x: 0, y: endY, z: frontZ },
  };
  const back: CratePart = {
    name: "back",
    size: { x: innerWidth, y: endHeight, z: wall },
    position: { x: 0, y: endY, z: backZ },
  };

  const parts = [floor, left, right, front, back];
  if (lidPart) {
    parts.push(lidPart);
  }

  return {
    ok: true,
    parts,
    solids: parts,
    fasteners: buttScrews(width, depth, wall, wallBottom, wallHeight, joint),
  };
}
