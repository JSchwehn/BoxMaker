export type JointKind = "butt-screw" | "box" | "dovetail";

export type ButtScrewJoint = {
  kind: "butt-screw";
  screwCount: number;
  screwDiameter: number;
  screwMargin: number;
};

export type BoxJoint = {
  kind: "box";
  fingerWidth: number;
};

export type DovetailJoint = {
  kind: "dovetail";
  pinWidth: number;
};

export type Joint = ButtScrewJoint | BoxJoint | DovetailJoint;

export const dovetailRatio = 6;

export const defaultJoint: ButtScrewJoint = {
  kind: "butt-screw",
  screwCount: 3,
  screwDiameter: 4,
  screwMargin: 4,
};

function roundHalfMm(value: number): number {
  return Math.round(value * 2) / 2;
}

export function suggestScrewMargin(wall: number): number {
  return roundHalfMm(wall / 2);
}

export type FingerPlan = {
  count: number;
  size: number;
};

export function fingerPlan(
  wallHeight: number,
  fingerWidth: number,
): { ok: true; plan: FingerPlan } | { ok: false; error: string } {
  if (!(fingerWidth > 0)) {
    return { ok: false, error: "Fingerbreite muss größer als 0 mm sein." };
  }
  let count = Math.round(wallHeight / fingerWidth);
  if (count < 3) {
    count = 3;
  }
  if (count % 2 === 0) {
    count += 1;
  }
  const size = wallHeight / count;
  if (!(size > 0.5)) {
    return { ok: false, error: "Fingerzinken zu klein für die Wandhöhe." };
  }
  return { ok: true, plan: { count, size } };
}

export function isPin(index: number, startWithPin: boolean): boolean {
  return startWithPin ? index % 2 === 0 : index % 2 === 1;
}

export function dovetailOffset(wall: number): number {
  return wall / dovetailRatio;
}

export function validateDovetail(wall: number, wallHeight: number, pinWidth: number): string | null {
  if (!(pinWidth > 0)) {
    return "Zinkenbreite muss größer als 0 mm sein.";
  }
  const plan = fingerPlan(wallHeight, pinWidth);
  if (!plan.ok) {
    return "Schwalbenschwanz zu klein für die Wandhöhe.";
  }
  if (!(plan.plan.size - 2 * dovetailOffset(wall) > 0.5)) {
    return "Schwalbenschwanz zu spitz für die Wandstärke. Zinkenbreite erhöhen.";
  }
  return null;
}

export function validateButtScrew(
  wall: number,
  wallHeight: number,
  joint: ButtScrewJoint,
): string | null {
  if (!(Number.isInteger(joint.screwCount) && joint.screwCount >= 1)) {
    return "Schraubenanzahl muss mindestens 1 sein.";
  }
  if (!(joint.screwDiameter > 0 && joint.screwDiameter < wall)) {
    return "Schraubendurchmesser muss kleiner als die Wandstärke sein.";
  }
  if (!(joint.screwMargin >= 0)) {
    return "Randabstand darf nicht negativ sein.";
  }
  const inner = wallHeight - 2 * joint.screwMargin;
  if (!(inner > joint.screwDiameter)) {
    return "Randabstand lässt keinen Platz für Schrauben.";
  }
  if (joint.screwCount > 1) {
    const step = inner / (joint.screwCount - 1);
    if (step < joint.screwDiameter) {
      return "Schrauben sitzen zu eng. Anzahl oder Randabstand ändern.";
    }
  }
  return null;
}

export function screwHeights(
  wallBottom: number,
  wallHeight: number,
  count: number,
  margin: number,
): number[] {
  if (count === 1) {
    return [wallBottom + wallHeight / 2];
  }
  const inner = wallHeight - 2 * margin;
  const step = inner / (count - 1);
  return Array.from({ length: count }, (_, index) => wallBottom + margin + index * step);
}
