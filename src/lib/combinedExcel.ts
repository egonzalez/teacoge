import { selectHistoryExport, type HistoryExportSelection } from "./historyExportSelection";
import { sleepSeries, mealSeries } from "./extraChartSeries";
import { buildSheets, fileBase } from "./export";
import { behaviorCalendar, calendarRecordCounts, episodeMark, addDay } from "./chartViews";
import { behaviorChartSeries } from "./behaviorChart";
import { sphincterChartSeries } from "./sphincterChart";
import { clinicalSeries, illnessChartEpisodes, periodEpisodes } from "./clinicalCharts";
import { findPatterns } from "./patterns";
import { KIND_LABEL, type TimelineEntry } from "./logs";
import { PDF_COLORS, drawCombinedOnly, individualChartKinds } from "./pdfCharts";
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
  const sleep = new Map(sleepSeries(entries).map((p) => [p.day, p.total]));
  const meals = new Map(mealSeries(entries).map((p) => [p.day, p.total]));
  const pDays = periodDays(entries);
  const illDays = new Map<string, string>();
  for (const ep of illnessChartEpisodes(entries)) {
    const end = ep.end ?? ep.points.at(-1)?.day ?? ep.start;
    for (let d = ep.start; d <= end; d = addDay(d)) illDays.set(d, ep.name);
  }
  const firstDay = days[0], lastDay = days.at(-1);
  if (!firstDay || !lastDay) return [];
  const out = [];
  for (let d = firstDay; d <= lastDay && out.length < 400; d = addDay(d)) {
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
      sleep: sleep.get(d) ?? null,
      meal: meals.get(d) ?? null,
      medication: entries.filter((e) => e.kind === "MEDICATION" && e.at.slice(0, 10) === d).length,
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
  SPHINCTER: PDF_COLORS.urineNormal, MEAL: PDF_COLORS.meal, SLEEP: [200, 196, 232], MEDICATION: [214, 226, 190],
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
async function chartPng(entries: TimelineEntry[], heading?: string) {
  if (typeof window === "undefined" || typeof document.createElement("canvas").getContext !== "function") return null;
  const { jsPDF } = await import("jspdf");
  const W = 760;
  const probe = new jsPDF({ unit: "pt", format: [W, 2000] });
  const h = drawCombinedOnly(probe, entries, 20, 30, W - 40, heading) + 10;
  const H = Math.max(h, 360);
  const doc = new jsPDF({ unit: "pt", format: [W, H], orientation: W > H ? "landscape" : "portrait" });
  drawCombinedOnly(doc, entries, 20, 30, W - 40, heading);
  const pdfjs = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(doc.output("arraybuffer")) }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width; canvas.height = viewport.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No se pudo preparar la gráfica de Excel");
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return { base64: canvas.toDataURL("image/png"), width: viewport.width / 2, height: viewport.height / 2 };
}

export async function exportCombinedExcel(patientName: string, rangeLabel: string, entries: TimelineEntry[], selection?: HistoryExportSelection) {
  const { charts, records, chartKinds } = selectHistoryExport(entries, selection);
  const sheets = buildSheets(records);
  if (!charts.length && !records.length) throw new Error("No hay registros que exportar");
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  let hasChart = false;
  book.calcProperties.fullCalcOnLoad = true;
  const sub = `Periodo: ${rangeLabel} · Generado el ${new Date().toLocaleDateString("es-ES")}`;

  // 1. Registros
  if (records.length) {
  const ws1 = book.addWorksheet("Registros");
  titleRows(ws1, `${patientName} · Registros seleccionados`, sub);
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

  }
  if (charts.length) {
  // 2. Calendario con los mismos tonos del PDF
  const ws2 = book.addWorksheet("Calendario");
  titleRows(ws2, `${patientName} · Calendario`, sub);
  ws2.columns = WEEK.map(() => ({ width: 22 }));
  for (const m of behaviorCalendar(charts)) {
    ws2.addRow([m.title]).font = { name: "Arial", bold: true, size: 12, color: { argb: hex(TITLE) } };
    const hr = ws2.addRow(WEEK);
    hr.eachCell((c) => { fill(c, [236, 238, 243]); c.font = { name: "Arial", bold: true, size: 9 }; c.alignment = { horizontal: "center" }; });
    for (const w of m.weeks) {
      const row = ws2.addRow(w.map((c) => {
        if (!c) return "";
        const parts = [String(+c.day.slice(8, 10))];
        for (const record of calendarRecordCounts(c)) parts.push(`${record.label}: ${record.value}`);
        if (c.count) parts.push(`Conducta S:${c.total} C:${c.count}`);
        if (c.urine || c.feces) parts.push(`Pis ${c.urine} · Caca ${c.feces}${c.escapes ? ` · Escapes ${c.escapes}` : ""}`);
        if (c.period || c.periodN) parts.push(`Regla [${episodeMark(c.periodStart, c.periodEnd)}]`);
        if (c.illness || c.illnessN) parts.push(`Enfermedad [${episodeMark(c.illnessStart, c.illnessEnd)}]`);
        return parts.join("\n");
      }));
      row.height = Math.max(62, ...w.map((c) => c ? 28 + calendarRecordCounts(c).length * 14 + (c.period ? 14 : 0) + (c.illness ? 14 : 0) + (c.count ? 14 : 0) + (c.urine || c.feces ? 14 : 0) : 0));
      w.forEach((c, i) => {
        const cell = row.getCell(i + 1);
        const mix = [0, 0.15, 0.3, 0.48, 0.68, 0.9][c?.level ?? 0] ?? 0;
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
  const legends = [
    { kind: "PERIOD", label: "Menstruación", color: PDF_COLORS.flowFill },
    { kind: "ILLNESS", label: "Enfermedad", color: PDF_COLORS.illnessFill },
    { kind: "SPHINCTER", label: "Pis", color: PDF_COLORS.urineNormal },
    { kind: "SPHINCTER", label: "Caca", color: PDF_COLORS.fecesNormal },
    { kind: "SPHINCTER", label: "Escapes", color: PDF_COLORS.fecesEscape },
    { kind: "ABC", label: "Conducta", color: tint(PDF_COLORS.count, 0.48) },
    { kind: "SLEEP", label: "Descanso", color: PDF_COLORS.sleep },
    { kind: "MEAL", label: "Comida", color: PDF_COLORS.meal },
    { kind: "MEDICATION", label: "Medicación", color: PDF_COLORS.medication },
  ].filter((item) => chartKinds.some((kind) => kind === item.kind));
  const lg = ws2.addRow(legends.map((item) => item.label));
  legends.forEach((item, i) => { const cell = lg.getCell(i + 1); fill(cell, item.color); cell.font = { name: "Arial", size: 8, bold: true }; });

  // 3. Gráfica: imagen idéntica al PDF + datos con los mismos colores
  const ws3 = book.addWorksheet("Gráfica");
  titleRows(ws3, `${patientName} · Gráfica conjunta`, sub);
  const img = await chartPng(charts);
  if (img) {
    hasChart = true;
    const id = book.addImage({ base64: img.base64, extension: "png" });
    ws3.addImage(id, { tl: { col: 0, row: 3 }, ext: { width: img.width, height: img.height } });
    const rows = Math.ceil(img.height / 20) + 1;
    for (let i = 0; i < rows; i++) ws3.addRow([]);
  }
  const daily = combinedDailyRows(charts);
  const columnDefs = [
    { kind: null, label: "Fecha", color: null, value: (r: typeof daily[number]) => es(r.day) },
    { kind: "ABC", label: "Suma de niveles", color: PDF_COLORS.level, value: (r: typeof daily[number]) => r.level },
    { kind: "ABC", label: "Nº conductas", color: PDF_COLORS.count, value: (r: typeof daily[number]) => r.count },
    { kind: "SPHINCTER", label: "Pis sin escape", color: PDF_COLORS.urineNormal, value: (r: typeof daily[number]) => r.urineNormal },
    { kind: "SPHINCTER", label: "Pis con escape", color: PDF_COLORS.urineEscape, value: (r: typeof daily[number]) => r.urineEscape },
    { kind: "SPHINCTER", label: "Caca sin escape", color: PDF_COLORS.fecesNormal, value: (r: typeof daily[number]) => r.fecesNormal },
    { kind: "SPHINCTER", label: "Caca con escape", color: PDF_COLORS.fecesEscape, value: (r: typeof daily[number]) => r.fecesEscape },
    { kind: "PERIOD", label: "Sangrado (1-3)", color: PDF_COLORS.flowFill, value: (r: typeof daily[number]) => r.flow },
    { kind: "ILLNESS", label: "Fiebre (ºC)", color: PDF_COLORS.illnessFill, value: (r: typeof daily[number]) => r.fever },
    { kind: "PERIOD", label: "Día de regla", color: PDF_COLORS.flowFill, value: (r: typeof daily[number]) => r.period ? "Sí" : "No" },
    { kind: "ILLNESS", label: "Enfermedad", color: PDF_COLORS.illnessFill, value: (r: typeof daily[number]) => r.illness },
    { kind: "SLEEP", label: "Descanso (h)", color: PDF_COLORS.sleep, value: (r: typeof daily[number]) => r.sleep },
    { kind: "MEAL", label: "Comida (% comido)", color: PDF_COLORS.meal, value: (r: typeof daily[number]) => r.meal },
    { kind: "MEDICATION", label: "Medicación (tomas)", color: PDF_COLORS.medication, value: (r: typeof daily[number]) => r.medication },
  ].filter((column) => !selection || column.kind === null || chartKinds.some((kind) => kind === column.kind));
  const hr3 = headerRow(ws3, columnDefs.map((column) => column.label));
  columnDefs.forEach((column, i) => { if (column.color) fill(hr3.getCell(i + 1), column.color); });
  const first = hr3.number + 1;
  daily.forEach((r) => ws3.addRow(columnDefs.map((column) => column.value(r))));
  bodyStyle(ws3, first);
  ws3.columns.forEach((c, i) => { c.width = i === 3 ? 30 : 14; });
  const last = first + daily.length - 1;

  // 3b. Una hoja por ficha con su gráfica aislada
  const individual = individualChartKinds(charts);
  if (individual.length > 1) {
    for (const kind of individual) {
      const wsK = book.addWorksheet(`Gráfica ${KIND_LABEL[kind]}`.slice(0, 31));
      titleRows(wsK, `${patientName} · Gráfica ${KIND_LABEL[kind]}`, sub);
      const kImg = await chartPng(charts.filter((e) => e.kind === kind), `Gráfica · ${KIND_LABEL[kind]}`);
      if (kImg) {
        const kId = book.addImage({ base64: kImg.base64, extension: "png" });
        wsK.addImage(kId, { tl: { col: 0, row: 3 }, ext: { width: kImg.width, height: kImg.height } });
      }
    }
  }

  // 4. Patrones
  const ws4 = book.addWorksheet("Patrones");
  titleRows(ws4, `${patientName} · Patrones`, sub);
  ws4.columns = [{ width: 70 }, { width: 16 }, { width: 16 }, { width: 14 }];
  const sec = (t: string, c: RGB) => { const r = ws4.addRow([t]); fill(r.getCell(1), c); r.font = { name: "Arial", bold: true, size: 11, color: { argb: hex(TITLE) } }; };
  sec("Patrones generales", HEAD);
  findPatterns(charts).forEach((l, i) => { const r = ws4.addRow([`· ${l}`]); r.getCell(1).alignment = { wrapText: true }; r.font = { name: "Arial", size: 10 }; if (i % 2) fill(r.getCell(1), ALT); });
  ws4.addRow([]);
  if (chartKinds.includes("ABC") && chartKinds.includes("PERIOD")) {
  sec("Menstruación y conducta", PDF_COLORS.flowFill);
  const h4 = headerRow(ws4, ["", "Días con regla", "Días sin regla", "Diferencia"]);
  fill(h4.getCell(2), PDF_COLORS.flowFill);
  const periodCol = String.fromCharCode(65 + columnDefs.findIndex((c) => c.label === "Día de regla"));
  const rg = (c: string) => `'Gráfica'!${c}${first}:${c}${Math.max(last, first)}`;
  const b0 = h4.number + 1;
  const avg = (col: string, v: string) => ({ formula: `IFERROR(AVERAGEIF(${rg(periodCol)},"${v}",${rg(col)}),0)` });
  ws4.addRow(["Días", { formula: `COUNTIF(${rg(periodCol)},"Sí")` }, { formula: `COUNTIF(${rg(periodCol)},"No")` }, ""]);
  ws4.addRow(["Media diaria de suma de niveles", avg("B", "Sí"), avg("B", "No"), { formula: `B${b0 + 1}-C${b0 + 1}` }]);
  ws4.addRow(["Media diaria de nº de conductas", avg("C", "Sí"), avg("C", "No"), { formula: `B${b0 + 2}-C${b0 + 2}` }]);
  ws4.addRow(["Total de conductas", { formula: `SUMIF(${rg(periodCol)},"Sí",${rg("C")})` }, { formula: `SUMIF(${rg(periodCol)},"No",${rg("C")})` }, ""]);
  bodyStyle(ws4, b0);
  for (let i = b0; i < b0 + 4; i++) { fill(ws4.getCell(`B${i}`), tint(PDF_COLORS.flowFill, 0.5)); for (const c of ["B", "C", "D"]) ws4.getCell(`${c}${i}`).numFmt = "0.0;-0.0;-"; }
  ws4.addRow([]);
  ws4.addRow(["Nota: los días con regla van del inicio al fin de cada episodio registrado."]).font = { name: "Arial", italic: true, size: 9 };

  }
  }
  const data = await book.xlsx.writeBuffer();
  const blob = new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const name = `${fileBase(patientName)}-historial-conjunto.xlsx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { blob, name, hasChart };
}
