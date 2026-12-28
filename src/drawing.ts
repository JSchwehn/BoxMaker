import { cssHex, partColors } from "./colors";
import type { CrateDims, LidKind } from "./crate";

export type DrawingDims = {
  width: number;
  height: number;
  depth: number;
  wall: number;
  lid: LidKind;
  innerWidth: number;
  innerDepth: number;
  innerHeight: number;
};

export type DrawCmd =
  | { t: "line"; x1: number; y1: number; x2: number; y2: number }
  | { t: "poly"; points: { x: number; y: number }[]; fill?: number }
  | { t: "text"; x: number; y: number; text: string; anchor?: "start" | "middle" | "end" };

export type DrawingLayout = {
  cmds: DrawCmd[];
  width: number;
  height: number;
};

function formatMm(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

export function makeDrawingDims(outer: CrateDims, lid: LidKind): DrawingDims {
  const closed = lid !== "none";
  return {
    width: outer.width,
    height: outer.height,
    depth: outer.depth,
    wall: outer.wall,
    lid,
    innerWidth: outer.width - 2 * outer.wall,
    innerDepth: outer.depth - 2 * outer.wall,
    innerHeight: outer.height - outer.wall - (closed ? outer.wall : 0),
  };
}

function shift(cmds: DrawCmd[], dx: number, dy: number): DrawCmd[] {
  return cmds.map((cmd) => {
    if (cmd.t === "line") {
      return { ...cmd, x1: cmd.x1 + dx, y1: cmd.y1 + dy, x2: cmd.x2 + dx, y2: cmd.y2 + dy };
    }
    if (cmd.t === "poly") {
      return { ...cmd, points: cmd.points.map((point) => ({ x: point.x + dx, y: point.y + dy })) };
    }
    return { ...cmd, x: cmd.x + dx, y: cmd.y + dy };
  });
}

function dimH(cmds: DrawCmd[], x: number, y: number, length: number, value: number, offset: number) {
  const dimY = y + offset;
  const labelY = offset >= 0 ? dimY + 11 : dimY - 4;
  cmds.push(
    { t: "line", x1: x, y1: y, x2: x, y2: dimY },
    { t: "line", x1: x + length, y1: y, x2: x + length, y2: dimY },
    { t: "line", x1: x, y1: dimY, x2: x + length, y2: dimY },
    { t: "line", x1: x, y1: dimY - 2.5, x2: x, y2: dimY + 2.5 },
    { t: "line", x1: x + length, y1: dimY - 2.5, x2: x + length, y2: dimY + 2.5 },
    { t: "text", x: x + length / 2, y: labelY, text: formatMm(value), anchor: "middle" },
  );
}

function dimV(cmds: DrawCmd[], x: number, y: number, length: number, value: number, offset: number) {
  const dimX = x + offset;
  cmds.push(
    { t: "line", x1: x, y1: y, x2: dimX, y2: y },
    { t: "line", x1: x, y1: y + length, x2: dimX, y2: y + length },
    { t: "line", x1: dimX, y1: y, x2: dimX, y2: y + length },
    { t: "line", x1: dimX - 2.5, y1: y, x2: dimX + 2.5, y2: y },
    { t: "line", x1: dimX - 2.5, y1: y + length, x2: dimX + 2.5, y2: y + length },
    {
      t: "text",
      x: offset >= 0 ? dimX + 4 : dimX - 4,
      y: y + length / 2 + 3,
      text: formatMm(value),
      anchor: offset >= 0 ? "start" : "end",
    },
  );
}

function elevation(
  label: string,
  boxW: number,
  boxH: number,
  innerW: number,
  innerH: number,
  wall: number,
  lid: LidKind,
  fill: number,
): DrawCmd[] {
  const target = 170;
  const s = target / Math.max(boxW, boxH);
  const w = boxW * s;
  const h = boxH * s;
  const wallS = wall * s;
  const innerWS = innerW * s;
  const innerHS = innerH * s;
  const ox = 0;
  const oy = 16;
  const innerX = ox + wallS;
  const innerY = oy + (lid !== "none" ? wallS : 0);
  const cmds: DrawCmd[] = [];

  cmds.push({
    t: "poly",
    points: [
      { x: ox, y: oy },
      { x: ox + w, y: oy },
      { x: ox + w, y: oy + h },
      { x: ox, y: oy + h },
    ],
    fill,
  });
  cmds.push({
    t: "poly",
    points: [
      { x: innerX, y: innerY },
      { x: innerX + innerWS, y: innerY },
      { x: innerX + innerWS, y: innerY + innerHS },
      { x: innerX, y: innerY + innerHS },
    ],
    fill: 0xffffff,
  });
  cmds.push({ t: "text", x: ox + w / 2, y: oy - 8, text: label, anchor: "middle" });

  dimH(cmds, ox, oy + h, w, boxW, 18);
  dimH(cmds, innerX, oy + h, innerWS, innerW, 36);
  dimV(cmds, ox + w, oy, h, boxH, 22);
  dimV(cmds, ox + w, innerY, innerHS, innerH, 52);
  dimH(cmds, ox, oy + h / 2, wallS, wall, -18);
  if (lid !== "none") {
    dimV(cmds, ox + wallS / 2, oy, wallS, wall, -18);
  }

  return cmds;
}

function isoProject(x: number, y: number, z: number): { x: number; y: number } {
  const cos = Math.sqrt(3) / 2;
  const sin = 0.5;
  return { x: (x - z) * cos, y: -y + (x + z) * sin };
}

function face(
  cmds: DrawCmd[],
  to: (x: number, y: number, z: number) => { x: number; y: number },
  corners: [number, number, number][],
  fill: number,
) {
  cmds.push({
    t: "poly",
    points: corners.map(([x, y, z]) => to(x, y, z)),
    fill,
  });
}

function isometric(dims: DrawingDims): DrawCmd[] {
  const target = 160;
  const s = target / Math.max(dims.width, dims.height, dims.depth);
  const w = dims.width * s;
  const h = dims.height * s;
  const d = dims.depth * s;
  const t = dims.wall * s;
  const hf = h - t;
  const to = (x: number, y: number, z: number) => isoProject(x, y, z);
  const cmds: DrawCmd[] = [];

  if (dims.lid === "overlay") {
    face(cmds, to, [[w, 0, 0], [w, 0, d], [w, h, d], [w, h, 0]], partColors.right);
    face(cmds, to, [[0, h, 0], [w, h, 0], [w, h, d], [0, h, d]], partColors.lid);
    face(cmds, to, [[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]], partColors.front);
  } else if (dims.lid === "inset") {
    face(cmds, to, [[w, 0, 0], [w, 0, d], [w, h, d], [w, h, 0]], partColors.right);
    face(cmds, to, [[0, 0, 0], [w, 0, 0], [w, hf, 0], [0, hf, 0]], partColors.front);
    face(cmds, to, [[0, hf, 0], [t, hf, 0], [t, h, 0], [0, h, 0]], partColors.left);
    face(cmds, to, [[w - t, hf, 0], [w, hf, 0], [w, h, 0], [w - t, h, 0]], partColors.right);
    face(cmds, to, [[t, hf, 0], [w - t, hf, 0], [w - t, h, 0], [t, h, 0]], partColors.lid);
    face(cmds, to, [[t, h, 0], [w - t, h, 0], [w - t, h, d], [t, h, d]], partColors.lid);
  } else {
    face(cmds, to, [[t, t, t], [t, t, d - t], [t, h, d - t], [t, h, t]], partColors.left);
    face(cmds, to, [[t, t, d - t], [w - t, t, d - t], [w - t, h, d - t], [t, h, d - t]], partColors.back);
    face(cmds, to, [[t, t, t], [w - t, t, t], [w - t, t, d - t], [t, t, d - t]], partColors.floor);
    face(cmds, to, [[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]], partColors.front);
    face(cmds, to, [[w, 0, 0], [w, 0, d], [w, h, d], [w, h, 0]], partColors.right);
    face(cmds, to, [[0, h, 0], [w, h, 0], [w, h, t], [0, h, t]], partColors.front);
    face(cmds, to, [[w - t, h, t], [w, h, t], [w, h, d], [w - t, h, d]], partColors.right);
    face(cmds, to, [[0, h, d - t], [w, h, d - t], [w, h, d], [0, h, d]], partColors.back);
    face(cmds, to, [[0, h, t], [t, h, t], [t, h, d - t], [0, h, d - t]], partColors.left);
  }

  const edges: [number, number, number, number, number, number][] =
    dims.lid === "overlay"
    ? [
        [0, 0, 0, w, 0, 0],
        [w, 0, 0, w, 0, d],
        [w, 0, 0, w, h, 0],
        [w, 0, d, w, h, d],
        [0, h, 0, w, h, 0],
        [w, h, 0, w, h, d],
        [w, h, d, 0, h, d],
        [0, h, d, 0, h, 0],
      ]
    : dims.lid === "inset"
    ? [
        [0, 0, 0, w, 0, 0],
        [w, 0, 0, w, 0, d],
        [w, 0, 0, w, h, 0],
        [w, 0, d, w, h, d],
        [0, h, 0, t, h, 0],
        [w - t, h, 0, w, h, 0],
        [w, h, 0, w, h, d],
        [0, hf, 0, w, hf, 0],
        [t, hf, 0, t, h, 0],
        [w - t, hf, 0, w - t, h, 0],
        [t, h, 0, w - t, h, 0],
        [t, h, 0, t, h, d],
        [w - t, h, 0, w - t, h, d],
        [t, h, d, w - t, h, d],
      ]
    : [
        [0, 0, 0, w, 0, 0],
        [w, 0, 0, w, 0, d],
        [w, 0, 0, w, h, 0],
        [w, 0, d, w, h, d],
        [0, h, 0, w, h, 0],
        [w, h, 0, w, h, t],
        [w, h, t, w, h, d],
        [w, h, d, 0, h, d],
        [0, h, d, 0, h, t],
        [0, h, t, 0, h, 0],
        [t, h, t, w - t, h, t],
        [w - t, h, t, w - t, h, d - t],
        [w - t, h, d - t, t, h, d - t],
        [t, h, d - t, t, h, t],
        [t, t, t, w - t, t, t],
        [w - t, t, t, w - t, t, d - t],
        [t, t, t, t, t, d - t],
      ];
  for (const [x1, y1, z1, x2, y2, z2] of edges) {
    const a = to(x1, y1, z1);
    const b = to(x2, y2, z2);
    cmds.push({ t: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y });
  }

  const box = bounds(cmds);
  const midX = (box.minX + box.maxX) / 2;
  const midY = (box.minY + box.maxY) / 2;
  cmds.push({ t: "text", x: midX, y: box.minY - 16, text: "Isometrisch", anchor: "middle" });
  cmds.push({ t: "text", x: midX, y: box.maxY + 16, text: formatMm(dims.width), anchor: "middle" });
  cmds.push({ t: "text", x: box.maxX + 10, y: midY, text: formatMm(dims.height), anchor: "start" });
  cmds.push({ t: "text", x: box.maxX - 8, y: box.maxY + 16, text: formatMm(dims.depth), anchor: "start" });
  return cmds;
}

function bounds(cmds: DrawCmd[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const cmd of cmds) {
    if (cmd.t === "line") {
      add(cmd.x1, cmd.y1);
      add(cmd.x2, cmd.y2);
    } else if (cmd.t === "poly") {
      for (const point of cmd.points) {
        add(point.x, point.y);
      }
    } else {
      const width = cmd.text.length * 6.2;
      const left = cmd.anchor === "end" ? cmd.x - width : cmd.anchor === "start" ? cmd.x : cmd.x - width / 2;
      add(left, cmd.y - 11);
      add(left + width, cmd.y + 3);
    }
  }
  return { minX, minY, maxX, maxY };
}

export function layoutDrawing(dims: DrawingDims): DrawingLayout {
  const front = elevation(
    "Front",
    dims.width,
    dims.height,
    dims.innerWidth,
    dims.innerHeight,
    dims.wall,
    dims.lid,
    partColors.front,
  );
  const side = elevation(
    "Seite",
    dims.depth,
    dims.height,
    dims.innerDepth,
    dims.innerHeight,
    dims.wall,
    dims.lid,
    partColors.right,
  );
  const iso = isometric(dims);
  const isoBox = bounds(iso);
  const frontBox = bounds(front);
  const gap = 36;
  const isoW = isoBox.maxX - isoBox.minX;
  const isoH = isoBox.maxY - isoBox.minY;
  const cmds = [
    { t: "text" as const, x: 0, y: 0, text: "Maße in mm", anchor: "start" as const },
    ...shift(iso, -isoBox.minX, -isoBox.minY + 14),
    ...shift(front, isoW + gap - frontBox.minX, 14 - frontBox.minY),
    ...shift(side, isoW + gap - bounds(side).minX, 14 + Math.max(isoH, frontBox.maxY - frontBox.minY) + gap - bounds(side).minY),
  ];
  const box = bounds(cmds);
  const pad = 12;
  return {
    cmds: shift(cmds, pad - box.minX, pad - box.minY),
    width: box.maxX - box.minX + pad * 2,
    height: box.maxY - box.minY + pad * 2,
  };
}

export function renderDrawingSvg(dims: DrawingDims): string {
  const layout = layoutDrawing(dims);
  const body = layout.cmds
    .map((cmd) => {
      if (cmd.t === "line") {
        return `<line x1="${cmd.x1}" y1="${cmd.y1}" x2="${cmd.x2}" y2="${cmd.y2}" stroke="#1b1d21" stroke-width="1.2" fill="none"/>`;
      }
      if (cmd.t === "poly") {
        const points = cmd.points.map((point) => `${point.x},${point.y}`).join(" ");
        const fill = cmd.fill === undefined ? "none" : cssHex(cmd.fill);
        return `<polygon points="${points}" fill="${fill}" stroke="#1b1d21" stroke-width="1.2"/>`;
      }
      const anchor = cmd.anchor ?? "middle";
      return `<text x="${cmd.x}" y="${cmd.y}" text-anchor="${anchor}" font-size="11" fill="#1b1d21">${cmd.text}</text>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${layout.width} ${layout.height}" role="img" aria-label="Technische Zeichnung">${body}</svg>`;
}
