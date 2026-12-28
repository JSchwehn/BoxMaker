import type { CratePart, CratePartName } from "./crate";

const partLabel: Record<CratePartName, string> = {
  floor: "Boden",
  lid: "Deckel",
  left: "Links",
  right: "Rechts",
  front: "Vorne",
  back: "Hinten",
};

const labelOrder = ["Boden", "Links", "Rechts", "Vorne", "Hinten", "Deckel"];

export type CutItem = {
  name: string;
  qty: number;
  length: number;
  width: number;
  thickness: number;
  part?: CratePartName;
};

function panelFromPart(part: CratePart): { length: number; width: number; thickness: number } {
  const sides = [part.size.x, part.size.y, part.size.z].sort((left, right) => left - right);
  return { thickness: sides[0], width: sides[1], length: sides[2] };
}

export function cutListFromParts(parts: CratePart[]): CutItem[] {
  const grouped = new Map<
    string,
    { labels: string[]; qty: number; length: number; width: number; thickness: number }
  >();

  for (const part of parts) {
    const label = partLabel[part.name];
    const panel = panelFromPart(part);
    const key = `${panel.length}|${panel.width}|${panel.thickness}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.qty += 1;
      if (!existing.labels.includes(label)) {
        existing.labels.push(label);
      }
    } else {
      grouped.set(key, { labels: [label], qty: 1, ...panel });
    }
  }

  const partByLabel = new Map<string, CratePartName>(
    (Object.keys(partLabel) as CratePartName[]).map((name) => [partLabel[name], name]),
  );

  return [...grouped.values()]
    .map((group) => {
      const labels = [...group.labels].sort(
        (left, right) => labelOrder.indexOf(left) - labelOrder.indexOf(right),
      );
      return {
        name: labels.join(", "),
        qty: group.qty,
        length: group.length,
        width: group.width,
        thickness: group.thickness,
        part: partByLabel.get(labels[0]),
      };
    })
    .sort(
      (left, right) =>
        labelOrder.indexOf(left.name.split(", ")[0]) - labelOrder.indexOf(right.name.split(", ")[0]),
    );
}

export function nestItemsFromParts(parts: CratePart[]): CutItem[] {
  return parts.map((part) => ({
    name: partLabel[part.name],
    qty: 1,
    ...panelFromPart(part),
    part: part.name,
  }));
}

export function panelAreaM2(items: CutItem[]): number {
  let mm2 = 0;
  for (const item of items) {
    mm2 += item.qty * item.length * item.width;
  }
  return mm2 / 1_000_000;
}

export function stripLength(items: CutItem[], kerf: number): number {
  let totalQty = 0;
  let totalLength = 0;
  for (const item of items) {
    totalQty += item.qty;
    totalLength += item.qty * item.length;
  }
  if (totalQty === 0) {
    return 0;
  }
  return totalLength + (totalQty - 1) * kerf;
}
