import { jsPDF } from "jspdf";
import { colorForPart } from "./colors";
import type { CutItem } from "./cutlist";
import { stripLength } from "./cutlist";
import type { Joint } from "./joint";
import type { NestResult } from "./nest";

export type PdfModel = {
  filename: string;
  measure: "inner" | "outer";
  lid: boolean;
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
    `Deckel: ${model.lid ? "ja" : "nein"}`,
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
      `${item.qty} x ${item.name}   ${formatMm(item.length)} x ${formatMm(item.width)} x ${formatMm(item.thickness)} mm`,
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
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Zuschnitt-Skizze", left, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  if (!model.nest.ok) {
    doc.text(model.nest.error, left, y);
    return doc;
  }

  const nest = model.nest;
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

  return doc;
}

export function downloadCutPdf(model: PdfModel) {
  createCutPdf(model).save(model.filename);
}
