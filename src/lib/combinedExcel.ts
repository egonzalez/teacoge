import { buildSheets, fileBase } from "./export";
import { behaviorCalendar, addDay } from "./chartViews";
import { behaviorChartSeries } from "./behaviorChart";
import { sphincterChartSeries } from "./sphincterChart";
import { clinicalSeries, illnessChartEpisodes, periodEpisodes } from "./clinicalCharts";
import { findPatterns } from "./patterns";
import { KIND_LABEL, type TimelineEntry } from "./logs";
import { PDF_COLORS, drawCombinedOnly } from "./pdfCharts";
import type { Worksheet, Cell } from "exceljs";

const WEEK = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const es = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Días que pertenecen a algún episodio de menstruación (inicio a fin, o último registro). */
export function periodDays(entries: TimelineEntry[]) {
  const days = new Set<string>();
  for (const ep of periodEpisodes(entries)) {
    const end = (ep.end ?? ep.last).slice(0, 10);
    for (let d = ep.start.slice(0, 10); d <= end; d = addDay(d)) days.add(d);
  }
  return days;
}

/** Datos diarios de la gráfica conjunta: una fila por día del rango. */
export function combinedDailyRows(entries: TimelineEntry[]) {
  const dated = entries.filter((e) => e.at);
  if (!dated.length) return [];
  const days = dated.map((e) => e.at.slice(0, 10)).sort();
  const behavior = new Map(behaviorChartSeries(entries).map((p) => [p.day, p]));
  const sph = new Map(sphincterChartSeries(entries).map((p) => [p.day, p]));
  const flow = new Map(clinicalSeries(entries, "PERIOD").map((p) => [p.day, p.level]));
  const fever = new Map(clinicalSeries(entries, "ILLNESS").map((p) => [p.day, p.level]));
  const pDays = periodDays(entries);
  const illDays = new Map<string, string>();
  for (const ep of illnessChartEpisodes(entries)) {
    const end = ep.end ?? ep.points.at(-1)?.day ?? ep.start;
    for (let d = ep.start; d <= end; d = addDay(d)) illDays.set(d, ep.name);
  }
  const out = [];
  for (let d = days[0]!; d <= days[days.length - 1]! && out.length < 400; d = addDay(d)) {
    const b = behavior.get(d), s = sph.get(d);
    out.push({
      day: d,
      level: b?.total ?? 0,
      count: b?.count ?? 0,
      urineNormal: s?.urineNormal ?? 0,
      urineEscape: s?.urineEscape ?? 0,
      fecesNormal: s?.fecesNormal ?? 0,
      fecesEscape: s?.fecesEscape ?? 0,
      flow: flow.get(d) ?? null,
      fever: fever.get(d) ?? null,
      period: pDays.has(d),
      illness: illDays.get(d) ?? "",
    });
  }
  return out;
}

type RGB = readonly [number, number, number];
const hex = (c: RGB) => "FF" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
const tint = (c: RGB, mix: number) => c.map((v) => Math.round(v * mix + 255 * (1 - mix))) as unknown as RGB;
const HEAD: RGB = [245, 225, 215];
const ALT: RGB = [250, 248, 245];
const TITLE: RGB = [30, 40, 70];
const LINE = { style: "thin" as const, color: { argb: "FFE1E1E6" } };
const fill = (cell: Cell, c: RGB) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: hex(c) } }; };
const KIND_COLOR: Partial<Record<string, RGB>> = {
  ABC: PDF_COLORS.level, PERIOD: PDF_COLORS.flowFill, ILLNESS: PDF_COLORS.illnessFill,
  SPHINCTER: PDF_COLORS.urineNormal, MEAL: PDF_COLORS.fecesNormal, SLEEP: [200, 196, 232], MEDICATION: [214, 226, 190],
};

function titleRows(ws: Worksheet, text: string, sub: string) {
  ws.addRow([text]).font = { name: "Arial", bold: true, size: 14, color: { argb: hex(TITLE) } };
  ws.addRow([sub]).font = { name: "Arial", size: 9, color: { argb: hex(PDF_COLORS.text) } };
  ws.addRow([]);
}
function headerRow(ws: Worksheet, values: string[]) {
  const r = ws.addRow(values);
  r.eachCell((c) => { fill(c, HEAD); c.font = { name: "Arial", bold: true, size: 10 }; c.border = { top: LINE, bottom: LINE, left: LINE, right: LINE }; c.alignment = { vertical: "middle", wrapText: true }; });
  return r;
}
function bodyStyle(ws: Worksheet, from: number) {
  for (let i = from; i <= ws.rowCount; i++) {
    ws.getRow(i).eachCell({ includeEmpty: false }, (c) => {
      c.font = { name: "Arial", size: 9, ...(c.font?.bold ? { bold: true } : {}) };
      c.border = { top: LINE, bottom: LINE, left: LINE, right: LINE };
      c.alignment = { vertical: "top", wrapText: true };
      if ((i - from) % 2 === 1 && !c.fill) fill(c, ALT);
    });
  }
}

/** Dibuja la gráfica conjunta del PDF y la convierte en PNG (solo en el navegador). */
async function chartPng(entries: TimelineEntry[]) {
  if (typeof window === "undefined" || typeof document.createElement("canvas").getContext !== "function") return null;
  const { jsPDF } = await import("jspdf");
  const W = 760;
  const probe = new jsPDF({ unit: "pt", format: [W, 2000] });
  const h = drawCombinedOnly(probe, entries, 20, 30, W - 40) + 10;
  const H = Math.max(h, 360);
  const doc = new jsPDF({ unit: "pt", format: [W, H], orientation: W > H ? "landscape" : "portrait" });
  drawCombinedOnly(doc, entries, 20, 30, W - 40);
  const pdfjs = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output("arraybuffer")) }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width; canvas.height = viewport.height;
  await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
  return { base64: canvas.toDataURL("image/png"), width: viewport.width / 2, height: viewport.height / 2 };
}

export async function exportCombinedExcel(patientName: string, rangeLabel: string, entries: TimelineEntry[]) {
  const sheets = buildSheets(entries);
  if (!sheets.length) throw new Error("No hay registros que exportar");
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  book.calcProperties.fullCalcOnLoad = true;
  const sub = `Periodo: ${rangeLabel} · Generado el ${new Date().toLocaleDateString("es-ES")}`;

  // 1. Registros
  const ws1 = book.addWorksheet("Registros");
  titleRows(ws1, `${patientName} · Todos los registros`, sub);
  const cols = ["Ficha", ...new Set(sheets.flatMap((s) => s.rows.flatMap((r) => Object.keys(r))))];
  headerRow(ws1, cols);
  for (const s of sheets) for (const r of s.rows) {
    const row = ws1.addRow(cols.map((c) => (c === "Ficha" ? KIND_LABEL[s.kind] : r[c] ?? "")));
    const k = KIND_COLOR[s.kind];
    if (k) fill(row.getCell(1), tint(k, 0.6));
    row.getCell(1).font = { bold: true };
  }
  bodyStyle(ws1, 5);
  ws1.columns.forEach((c, i) => { c.width = i === 0 ? 14 : 20; });
  ws1.views = [{ state: "frozen", ySplit: 4 }];

  // 2. Calendario con los mismos tonos del PDF
  const ws2 = book.addWorksheet("Calendario");
  titleRows(ws2, `${patientName} · Calendario`, sub);
  ws2.columns = WEEK.map(() => ({ width: 22 }));
  for (const m of behaviorCalendar(entries)) {
    ws2.addRow([m.title]).font = { name: "Arial", bold: true, size: 12, color: { argb: hex(TITLE) } };
    const hr = ws2.addRow(WEEK);
    hr.eachCell((c) => { fill(c, [236, 238, 243]); c.font = { name: "Arial", bold: true, size: 9 }; c.alignment = { horizontal: "center" }; });
    for (const w of m.weeks) {
      const row = ws2.addRow(w.map((c) => {
        if (!c) return "";
        const parts = [String(+c.day.slice(8, 10))];
        if (c.count) parts.push(`Conducta S:${c.total} C:${c.count}`);
        if (c.urine || c.feces) parts.push(`Pis ${c.urine} · Caca ${c.feces}${c.escapes ? ` · Escapes ${c.escapes}` : ""}`);
        if (c.period || c.periodN) parts.push(`Regla${c.periodStart ? " [I]" : ""}${c.periodEnd ? " [F]" : ""}`);
        if (c.illness || c.illnessN) parts.push(`Enfermedad${c.illnessStart ? " [I]" : ""}${c.illnessEnd ? " [F]" : ""}`);
        return parts.join("\n");
      }));
      row.height = 62;
      w.forEach((c, i) => {
        const cell = row.getCell(i + 1);
        const mix = [0, 0.15, 0.3, 0.48, 0.68, 0.9][c?.level ?? 0]!;
        fill(cell, c ? tint(PDF_COLORS.count, mix) : [248, 248, 250]);
        cell.border = { top: LINE, bottom: LINE, left: LINE, right: LINE };
        cell.alignment = { vertical: "top", wrapText: true };
        const edge = c && (c.periodStart || c.periodEnd || c.illnessStart || c.illnessEnd);
        cell.font = { name: "Arial", size: 8, bold: !!edge, color: { argb: c?.period ? hex(PDF_COLORS.flow) : c?.illness ? "FF2F6FA8" : "FF1E1E28" } };
        if (edge) { const b = { style: "medium" as const, color: { argb: hex(c.period ? PDF_COLORS.flow : PDF_COLORS.sky) } }; cell.border = { top: b, bottom: b, left: b, right: b }; }
      });
    }
    ws2.addRow([]);
  }
  const lg = ws2.addRow(["Menstruación", "Enfermedad", "Pis", "Caca", "Escapes", "Conducta (más oscuro = más intensa)"]);
  [PDF_COLORS.flowFill, PDF_COLORS.illnessFill, PDF_COLORS.urineNormal, PDF_COLORS.fecesNormal, PDF_COLORS.fecesEscape, tint(PDF_COLORS.count, 0.48)].forEach((c, i) => { const cell = lg.getCell(i + 1); fill(cell, c); cell.font = { name: "Arial", size: 8, bold: true }; });

  // 3. Gráfica: imagen idéntica al PDF + datos con los mismos colores
  const ws3 = book.addWorksheet("Gráfica");
  titleRows(ws3, `${patientName} · Gráfica conjunta`, sub);
  let start = 4;
  const img = await chartPng(entries).catch(() => null);
  if (img) {
    const id = book.addImage({ base64: img.base64, extension: "png" });
    ws3.addImage(id, { tl: { col: 0, row: 3 }, ext: { width: img.width, height: img.height } });
    const rows = Math.ceil(img.height / 20) + 1;
    for (let i = 0; i < rows; i++) ws3.addRow([]);
    start += rows;
  }
  const daily = combinedDailyRows(entries);
  const gHead = ["Fecha", "Suma de niveles", "Nº conductas", "Barra conducta", "Pis sin escape", "Pis con escape", "Caca sin escape", "Caca con escape", "Sangrado (1-3)", "Fiebre (ºC)", "Día de regla", "Enfermedad"];
  const gColors: (RGB | null)[] = [null, PDF_COLORS.level, PDF_COLORS.count, PDF_COLORS.level, PDF_COLORS.urineNormal, PDF_COLORS.urineEscape, PDF_COLORS.fecesNormal, PDF_COLORS.fecesEscape, PDF_COLORS.flowFill, PDF_COLORS.illnessFill, PDF_COLORS.flowFill, PDF_COLORS.illnessFill];
  const hr3 = headerRow(ws3, gHead);
  gColors.forEach((c, i) => { if (c) fill(hr3.getCell(i + 1), c); });
  const first = hr3.number + 1;
  daily.forEach((r, i) => {
    const n = first + i;
    const row = ws3.addRow([es(r.day), r.level, r.count, { formula: `REPT("█",B${n})` }, r.urineNormal, r.urineEscape, r.fecesNormal, r.fecesEscape, r.flow, r.fever, r.period ? "Sí" : "No", r.illness]);
    row.getCell(4).font = { color: { argb: hex(PDF_COLORS.count) } };
    if (r.period) fill(row.getCell(11), tint(PDF_COLORS.flowFill, 0.7));
    if (r.illness) fill(row.getCell(12), tint(PDF_COLORS.illnessFill, 0.7));
  });
  bodyStyle(ws3, first);
  ws3.columns.forEach((c, i) => { c.width = i === 3 ? 30 : 14; });
  const last = first + daily.length - 1;

  // 4. Patrones
  const ws4 = book.addWorksheet("Patrones");
  titleRows(ws4, `${patientName} · Patrones`, sub);
  ws4.columns = [{ width: 70 }, { width: 16 }, { width: 16 }, { width: 14 }];
  const sec = (t: string, c: RGB) => { const r = ws4.addRow([t]); fill(r.getCell(1), c); r.font = { name: "Arial", bold: true, size: 11, color: { argb: hex(TITLE) } }; };
  sec("Patrones generales", HEAD);
  findPatterns(entries).forEach((l, i) => { const r = ws4.addRow([`· ${l}`]); r.getCell(1).alignment = { wrapText: true }; r.font = { name: "Arial", size: 10 }; if (i % 2) fill(r.getCell(1), ALT); });
  ws4.addRow([]);
  sec("Menstruación y conducta", PDF_COLORS.flowFill);
  const h4 = headerRow(ws4, ["", "Días con regla", "Días sin regla", "Diferencia"]);
  fill(h4.getCell(2), PDF_COLORS.flowFill);
  const rg = (c: string) => `'Gráfica'!${c}${first}:${c}${Math.max(last, first)}`;
  const b0 = h4.number + 1;
  const avg = (col: string, v: string) => ({ formula: `IFERROR(AVERAGEIF(${rg("K")},"${v}",${rg(col)}),0)` });
  ws4.addRow(["Días", { formula: `COUNTIF(${rg("K")},"Sí")` }, { formula: `COUNTIF(${rg("K")},"No")` }, ""]);
  ws4.addRow(["Media diaria de suma de niveles", avg("B", "Sí"), avg("B", "No"), { formula: `B${b0 + 1}-C${b0 + 1}` }]);
  ws4.addRow(["Media diaria de nº de conductas", avg("C", "Sí"), avg("C", "No"), { formula: `B${b0 + 2}-C${b0 + 2}` }]);
  ws4.addRow(["Total de conductas", { formula: `SUMIF(${rg("K")},"Sí",${rg("C")})` }, { formula: `SUMIF(${rg("K")},"No",${rg("C")})` }, ""]);
  bodyStyle(ws4, b0);
  for (let i = b0; i < b0 + 4; i++) { fill(ws4.getCell(`B${i}`), tint(PDF_COLORS.flowFill, 0.5)); for (const c of ["B", "C", "D"]) ws4.getCell(`${c}${i}`).numFmt = "0.0;-0.0;-"; }
  ws4.addRow([]);
  ws4.addRow(["Nota: los días con regla van del inicio al fin de cada episodio registrado."]).font = { name: "Arial", italic: true, size: 9 };

  const data = await book.xlsx.writeBuffer();
  const blob = new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const name = `${fileBase(patientName)}-historial-conjunto.xlsx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { blob, name, hasChart: !!img };
}
