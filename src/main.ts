import "./style.css";
import { partsForCrate, toOuterDims, type LidKind, type MeasureMode } from "./crate";
import { colorForLabel, cssHex } from "./colors";
import { cutListFromParts, nestItemsFromParts, panelAreaM2, stripLength, type CutItem } from "./cutlist";
import { makeDrawingDims, renderDrawingSvg } from "./drawing";
import { suggestScrewMargin, type Joint } from "./joint";
import { nestOnSheet, renderSheetSvg } from "./nest";
import { createScene } from "./scene";
import { downloadCutPdf, pdfFilename, type PdfModel } from "./pdf";
import { parseSavedCrate, storageKey, stringifySavedCrate, isCrateDirty, type SavedCrate } from "./storage";

function requiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`missing ${selector}`);
  }
  return element;
}

const form = requiredElement<HTMLFormElement>("#crate-form");
const errorEl = requiredElement<HTMLParagraphElement>("#error");
const hintEl = requiredElement<HTMLParagraphElement>("#hint");
const cutListEl = requiredElement<HTMLElement>("#cut-list");
const sheetEl = requiredElement<HTMLElement>("#sheet");
const exportButton = requiredElement<HTMLButtonElement>("#export-pdf");
const saveButton = requiredElement<HTMLButtonElement>("#save-crate");
const clearSavedButton = requiredElement<HTMLButtonElement>("#clear-saved");
const viewport = requiredElement<HTMLDivElement>("#viewport");
const drawingEl = requiredElement<HTMLElement>("#drawing");
const tab3d = requiredElement<HTMLButtonElement>("#tab-3d");
const tabDrawing = requiredElement<HTMLButtonElement>("#tab-drawing");
const scene = createScene(viewport);
const resetViewButton = requiredElement<HTMLButtonElement>("#reset-view");
let lastExport: PdfModel | null = null;
let baseline: SavedCrate;

function showView(name: "3d" | "drawing") {
  const drawing = name === "drawing";
  viewport.hidden = drawing;
  drawingEl.hidden = !drawing;
  tab3d.setAttribute("aria-selected", drawing ? "false" : "true");
  tabDrawing.setAttribute("aria-selected", drawing ? "true" : "false");
  if (!drawing) {
    scene.resize();
  }
}

function readNumber(id: string): number {
  return Number(requiredElement<HTMLInputElement>(`#${id}`).value);
}

function readMeasureMode(): MeasureMode {
  const selected = form.querySelector<HTMLInputElement>('input[name="measure"]:checked');
  return selected?.value === "inner" ? "inner" : "outer";
}

function readLid(): LidKind {
  if (!requiredElement<HTMLInputElement>("#lid").checked) {
    return "none";
  }
  const selected = form.querySelector<HTMLInputElement>('input[name="lid-style"]:checked');
  return selected?.value === "inset" ? "inset" : "overlay";
}

function syncLidFields() {
  requiredElement<HTMLElement>("#config-lid").hidden = !requiredElement<HTMLInputElement>("#lid").checked;
}

function readJointKind(): Joint["kind"] {
  const selected = form.querySelector<HTMLInputElement>('input[name="joint"]:checked');
  if (selected?.value === "box") {
    return "box";
  }
  if (selected?.value === "dovetail") {
    return "dovetail";
  }
  return "butt-screw";
}

function readJoint(): Joint {
  const kind = readJointKind();
  if (kind === "box") {
    return { kind: "box", fingerWidth: readNumber("finger-width") };
  }
  if (kind === "dovetail") {
    return { kind: "dovetail", pinWidth: readNumber("finger-width") };
  }
  return {
    kind: "butt-screw",
    screwCount: Math.round(readNumber("screw-count")),
    screwDiameter: readNumber("screw-diameter"),
    screwMargin: readNumber("screw-margin"),
  };
}

function syncJointFields() {
  const kind = readJointKind();
  requiredElement<HTMLElement>("#config-butt").hidden = kind !== "butt-screw";
  requiredElement<HTMLElement>("#config-box").hidden = kind !== "box" && kind !== "dovetail";
  requiredElement<HTMLElement>("#finger-width-label").textContent =
    kind === "dovetail" ? "Zinkenbreite (mm)" : "Fingerbreite (mm)";
  requiredElement<HTMLElement>("#finger-hint").textContent =
    kind === "dovetail"
      ? "Ungerade Anzahl. Stirn mit Zapfen, Längswand mit Schwalben. Oben und unten halbe Zapfen. Steigung 1:6."
      : "Ungerade Anzahl, passend zur Wandhöhe. Seitenwand beginnt mit Zapfen.";
}

function applyScrewSuggestions() {
  const wall = readNumber("wall");
  requiredElement<HTMLInputElement>("#screw-margin").value = formatMm(suggestScrewMargin(wall));
}

function formatMm(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

function renderCutList(items: CutItem[], kerf: number) {
  const rows = items
    .map((item) => {
      const swatches = item.name
        .split(", ")
        .map((label) => {
          const color = cssHex(colorForLabel(label));
          return `<span class="swatch" style="background:${color}"></span>`;
        })
        .join("");
      return `<li><span class="swatches">${swatches}</span><span><strong>${item.qty}× ${formatMm(item.length)} × ${formatMm(item.width)} × ${formatMm(item.thickness)} mm</strong><br>${item.name}</span></li>`;
    })
    .join("");
  const total = stripLength(items, kerf);
  const area = panelAreaM2(items);
  cutListEl.hidden = false;
  cutListEl.innerHTML = `<h2>Schnittliste</h2><ul>${rows}</ul><p class="total">Leistenlänge inkl. Schnittbreite: ${formatMm(total)} mm</p><p class="total">Fläche: ${formatMm(area)} m²</p>`;
}

function renderSheet(items: CutItem[], kerf: number) {
  const nested = nestOnSheet(items, kerf);
  if (!nested.ok) {
    sheetEl.innerHTML = `<h2>Zuschnitt</h2><p class="empty">${nested.error}</p>`;
    return nested;
  }

  const cuts =
    nested.cuts === 1 ? "1 Schnitt" : `${nested.cuts} Schnitte`;
  sheetEl.innerHTML = `<h2>Zuschnitt auf Multiplex ${formatMm(nested.sheet.width)} × ${formatMm(nested.sheet.height)} mm</h2><p class="caption">Teile oben links. Streifen gleicher Höhe, ${cuts}, Schnittbreite ${formatMm(kerf)} mm.</p>${renderSheetSvg(nested)}`;
  return nested;
}

function renderDrawing(outer: { width: number; height: number; depth: number; wall: number }, lid: LidKind) {
  drawingEl.innerHTML = renderDrawingSvg(makeDrawingDims(outer, lid));
}

function clearSheet() {
  sheetEl.replaceChildren();
}

function clearDrawing() {
  drawingEl.replaceChildren();
}

function readSaved(): SavedCrate {
  return {
    measure: readMeasureMode(),
    width: readNumber("width"),
    height: readNumber("height"),
    depth: readNumber("depth"),
    wall: readNumber("wall"),
    lid: readLid(),
    joint: readJointKind(),
    screwCount: Math.round(readNumber("screw-count")),
    screwDiameter: readNumber("screw-diameter"),
    screwMargin: readNumber("screw-margin"),
    fingerWidth: readNumber("finger-width"),
    kerf: readNumber("kerf"),
  };
}

function setRadio(name: string, value: string) {
  const input = form.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`);
  if (input) {
    input.checked = true;
  }
}

function applySaved(saved: SavedCrate) {
  setRadio("measure", saved.measure);
  requiredElement<HTMLInputElement>("#width").value = formatMm(saved.width);
  requiredElement<HTMLInputElement>("#height").value = formatMm(saved.height);
  requiredElement<HTMLInputElement>("#depth").value = formatMm(saved.depth);
  requiredElement<HTMLInputElement>("#wall").value = formatMm(saved.wall);
  requiredElement<HTMLInputElement>("#lid").checked = saved.lid !== "none";
  setRadio("lid-style", saved.lid === "inset" ? "inset" : "overlay");
  setRadio("joint", saved.joint);
  requiredElement<HTMLInputElement>("#screw-count").value = String(saved.screwCount);
  requiredElement<HTMLInputElement>("#screw-diameter").value = formatMm(saved.screwDiameter);
  requiredElement<HTMLInputElement>("#screw-margin").value = formatMm(saved.screwMargin);
  requiredElement<HTMLInputElement>("#finger-width").value = formatMm(saved.fingerWidth);
  requiredElement<HTMLInputElement>("#kerf").value = formatMm(saved.kerf);
}

function readStore(): string | null {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function writeStore(value: string): boolean {
  try {
    localStorage.setItem(storageKey, value);
    return true;
  } catch {
    errorEl.hidden = false;
    errorEl.textContent = "Speichern im Browser nicht möglich.";
    return false;
  }
}

function removeStore() {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    errorEl.hidden = false;
    errorEl.textContent = "Löschen im Browser nicht möglich.";
  }
}

function setExport(model: PdfModel | null) {
  lastExport = model;
  exportButton.disabled = model === null;
}

function syncSaveButton() {
  saveButton.classList.toggle("dirty", isCrateDirty(readSaved(), baseline));
}

function markClean() {
  baseline = readSaved();
  syncSaveButton();
}

function update() {
  syncJointFields();
  syncLidFields();
  const mode = readMeasureMode();
  const lid = readLid();
  const kerf = readNumber("kerf");
  const joint = readJoint();
  const measure = mode === "inner" ? "Innenmaße" : "Außenmaße";
  const top =
    lid === "overlay" ? "Mit Deckel, aufgelegt." : lid === "inset" ? "Mit Deckel, eingelassen." : "Oben offen.";
  hintEl.textContent = `${measure} in Millimeter. ${top}`;

  const result = partsForCrate(
    {
      width: readNumber("width"),
      height: readNumber("height"),
      depth: readNumber("depth"),
      wall: readNumber("wall"),
    },
    mode,
    lid,
    joint,
  );

  if (!result.ok) {
    errorEl.hidden = false;
    errorEl.textContent = result.error;
    scene.setCrate(null);
    cutListEl.hidden = true;
    cutListEl.replaceChildren();
    clearSheet();
    clearDrawing();
    setExport(null);
    syncSaveButton();
    return;
  }

  if (!(kerf >= 0)) {
    errorEl.hidden = false;
    errorEl.textContent = "Schnittbreite darf nicht negativ sein.";
    scene.setCrate({ solids: result.solids, fasteners: result.fasteners });
    cutListEl.hidden = true;
    cutListEl.replaceChildren();
    clearSheet();
    clearDrawing();
    setExport(null);
    syncSaveButton();
    return;
  }

  errorEl.hidden = true;
  errorEl.textContent = "";
  scene.setCrate({ solids: result.solids, fasteners: result.fasteners });
  const dims = {
    width: readNumber("width"),
    height: readNumber("height"),
    depth: readNumber("depth"),
    wall: readNumber("wall"),
  };
  renderDrawing(toOuterDims(dims, mode, lid), lid);
  const listItems = cutListFromParts(result.parts);
  const nestItems = nestItemsFromParts(result.parts);
  renderCutList(listItems, kerf);
  const nest = renderSheet(nestItems, kerf);
  setExport({
    filename: pdfFilename(readNumber("width"), readNumber("height"), readNumber("depth")),
    measure: mode,
    lid,
    width: readNumber("width"),
    height: readNumber("height"),
    depth: readNumber("depth"),
    wall: readNumber("wall"),
    kerf,
    joint,
    items: listItems,
    nest,
  });
  syncSaveButton();
}

tab3d.addEventListener("click", () => showView("3d"));
tabDrawing.addEventListener("click", () => showView("drawing"));
resetViewButton.addEventListener("click", () => scene.resetView());

requiredElement<HTMLInputElement>("#wall").addEventListener("input", applyScrewSuggestions);

form.addEventListener("input", update);
form.addEventListener("change", update);
form.addEventListener("click", (event) => {
  if (
    event.target instanceof HTMLInputElement &&
    (event.target.name === "measure" ||
      event.target.name === "lid" ||
      event.target.name === "lid-style" ||
      event.target.name === "joint")
  ) {
    update();
  }
});
const saved = parseSavedCrate(readStore());
if (saved) {
  applySaved(saved);
}
markClean();
update();

saveButton.addEventListener("click", () => {
  const crate = readSaved();
  if (writeStore(stringifySavedCrate(crate))) {
    baseline = crate;
    syncSaveButton();
  }
});

clearSavedButton.addEventListener("click", () => {
  removeStore();
  form.reset();
  markClean();
  update();
});

exportButton.addEventListener("click", () => {
  if (lastExport) {
    downloadCutPdf(lastExport);
  }
});
