import { jsPDF } from "jspdf";
import { colorForPart } from "./colors";
import { toOuterDims, type LidKind } from "./crate";
import type { CutItem } from "./cutlist";
import { panelAreaM2, stripLength } from "./cutlist";
import { layoutDrawing, makeDrawingDims, type DrawCmd } from "./drawing";
import type { Joint } from "./joint";
import type { NestResult } from "./nest";

export type PdfModel = {
  filename: string;
  measure: "inner" | "outer";
  lid: LidKind;
  width: number;
  height: number;
  depth: number;
  wall: number;
  kerf: number;
  joint: Joint;
  items: CutItem[];
  nest: NestResult;
};

function formatMm(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

function rgb(color: number): [number, number, number] {
  return [(color >> 16) & 255, (color >> 8) & 255, color & 255];
}

export function pdfFilename(width: number, height: number, depth: number): string {
  return `boxmaker-${formatMm(width)}x${formatMm(height)}x${formatMm(depth)}.pdf`;
}

export function jointLabel(joint: Joint): string {
  if (joint.kind === "box") {
    return `Fingerzinken, Fingerbreite ${formatMm(joint.fingerWidth)} mm`;
  }
  if (joint.kind === "dovetail") {
    return `Schwalbenschwanz, Zinkenbreite ${formatMm(joint.pinWidth)} mm, Steigung 1:6`;
  }
  return `Stumpf mit Schrauben, ${joint.screwCount} pro Ecke, Durchmesser ${formatMm(joint.screwDiameter)} mm, Randabstand ${formatMm(joint.screwMargin)} mm`;
}

export function createCutPdf(model: PdfModel): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const left = 14;
  const right = 196;
  let y = 16;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("boxMaker Schnittliste", left, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const meta = [
    `Maße: ${model.measure === "inner" ? "innen" : "außen"}`,
    `Breite ${formatMm(model.width)} x Höhe ${formatMm(model.height)} x Tiefe ${formatMm(model.depth)} mm, Wand ${formatMm(model.wall)} mm`,
    `Deckel: ${model.lid === "overlay" ? "aufgelegt" : model.lid === "inset" ? "eingelassen" : "nein"}`,
    `Verbindung: ${jointLabel(model.joint)}`,
    `Schnittbreite ${formatMm(model.kerf)} mm`,
  ];
  for (const line of meta) {
    doc.text(line, left, y);
    y += 5;
  }
  y += 3;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Teile", left, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(20);

  for (const item of model.items) {
    if (item.part) {
      const [red, green, blue] = rgb(colorForPart(item.part));
      doc.setFillColor(red, green, blue);
      doc.rect(left, y - 3.2, 4, 4, "F");
    }
    doc.text(
      `${item.qty} x ${formatMm(item.length)} x ${formatMm(item.width)} x ${formatMm(item.thickness)} mm   ${item.name}`,
      left + 7,
      y,
    );
    y += 6;
  }

  doc.text(
    `Leistenlänge inkl. Schnittbreite: ${formatMm(stripLength(model.items, model.kerf))} mm`,
    left,
    y,
  );
  y += 6;
  doc.text(`Fläche: ${formatMm(panelAreaM2(model.items))} m²`, left, y);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Zuschnitt-Skizze", left, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  if (!model.nest.ok) {
    doc.text(model.nest.error, left, y);
  } else {
    drawNestSketch(doc, model, left, right, y);
  }

  drawDrawingPage(doc, model);
  return doc;
}

function drawNestSketch(doc: jsPDF, model: PdfModel, left: number, right: number, y: number) {
  const nest = model.nest;
  if (!nest.ok) {
    return;
  }

  const cuts = nest.cuts === 1 ? "1 Schnitt" : `${nest.cuts} Schnitte`;
  doc.text(
    `Multiplex ${formatMm(nest.sheet.width)} x ${formatMm(nest.sheet.height)} mm, ${cuts}, Schnittbreite ${formatMm(model.kerf)} mm`,
    left,
    y,
  );
  y += 5;

  let usedW = 0;
  let usedH = 0;
  for (const piece of nest.placed) {
    usedW = Math.max(usedW, piece.x + piece.width);
    usedH = Math.max(usedH, piece.y + piece.height);
  }
  const pad = 50;
  const viewW = Math.min(nest.sheet.width, Math.max(usedW + pad, 400));
  const viewH = Math.min(nest.sheet.height, Math.max(usedH + pad, 250));
  const maxW = right - left;
  const maxH = 287 - y;
  const scale = Math.min(maxW / viewW, maxH / viewH);
  const drawW = viewW * scale;
  const drawH = viewH * scale;

  if (y + drawH > 287) {
    doc.addPage();
    y = 16;
  }

  doc.setFillColor(244, 239, 227);
  doc.setDrawColor(107, 92, 73);
  doc.rect(left, y, drawW, drawH, "FD");

  for (const piece of nest.placed) {
    const [red, green, blue] = rgb(piece.color);
    const px = left + piece.x * scale;
    const py = y + piece.y * scale;
    const pw = piece.width * scale;
    const ph = piece.height * scale;
    doc.setFillColor(red, green, blue);
    doc.setDrawColor(42, 46, 53);
    doc.rect(px, py, pw, ph, "FD");
    if (pw > 16 && ph > 8) {
      doc.setFontSize(Math.max(6, Math.min(9, ph * 0.35)));
      doc.setTextColor(27, 29, 33);
      doc.text(piece.name, px + pw / 2, py + ph / 2 - 1, { align: "center" });
      doc.text(`${formatMm(piece.width)}x${formatMm(piece.height)}`, px + pw / 2, py + ph / 2 + 3, {
        align: "center",
      });
    }
  }
}

function drawCmd(doc: jsPDF, cmd: DrawCmd, ox: number, oy: number, scale: number) {
  if (cmd.t === "line") {
    doc.setDrawColor(27, 29, 33);
    doc.setLineWidth(0.2);
    doc.line(ox + cmd.x1 * scale, oy + cmd.y1 * scale, ox + cmd.x2 * scale, oy + cmd.y2 * scale);
    return;
  }
  if (cmd.t === "poly") {
    if (cmd.points.length < 2) {
      return;
    }
    if (cmd.fill !== undefined) {
      const [red, green, blue] = rgb(cmd.fill);
      doc.setFillColor(red, green, blue);
    }
    doc.setDrawColor(27, 29, 33);
    doc.setLineWidth(0.2);
    const start = cmd.points[0];
    const deltas: [number, number][] = [];
    for (let i = 1; i < cmd.points.length; i++) {
      deltas.push([
        (cmd.points[i].x - cmd.points[i - 1].x) * scale,
        (cmd.points[i].y - cmd.points[i - 1].y) * scale,
      ]);
    }
    const last = cmd.points[cmd.points.length - 1];
    deltas.push([(start.x - last.x) * scale, (start.y - last.y) * scale]);
    doc.lines(deltas, ox + start.x * scale, oy + start.y * scale, [1, 1], cmd.fill === undefined ? "S" : "FD", true);
    return;
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(27, 29, 33);
  const align = cmd.anchor === "end" ? "right" : cmd.anchor === "start" ? "left" : "center";
  doc.text(cmd.text, ox + cmd.x * scale, oy + cmd.y * scale, { align });
}

function drawDrawingPage(doc: jsPDF, model: PdfModel) {
  doc.addPage();
  const left = 14;
  let y = 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(27, 29, 33);
  doc.text("Technische Zeichnung", left, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Isometrisch, Front, Seite. Maße in mm.", left, y);
  y += 8;

  const outer = toOuterDims(
    { width: model.width, height: model.height, depth: model.depth, wall: model.wall },
    model.measure,
    model.lid,
  );
  const layout = layoutDrawing(makeDrawingDims(outer, model.lid));
  const maxW = 182;
  const maxH = 287 - y;
  const scale = Math.min(maxW / layout.width, maxH / layout.height);
  for (const cmd of layout.cmds) {
    drawCmd(doc, cmd, left, y, scale);
  }
}

export function downloadCutPdf(model: PdfModel) {
  createCutPdf(model).save(model.filename);
}
