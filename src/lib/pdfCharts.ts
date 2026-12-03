import { sleepSeries, mealSeries } from "./extraChartSeries";
import { clinicalSeries, illnessChartEpisodes, periodChartEpisodes } from "./clinicalCharts";
import { GState } from "jspdf";
import type { TimelineEntry } from "./logs";
import { behaviorChartSeries } from "./behaviorChart";
import { sphincterChartSeries, type SphincterChartKey } from "./sphincterChart";
import { KIND_LABEL } from "./logs";
import { behaviorCalendar, calendarRecordCounts, episodeMark, shortDay } from "./chartViews";

type Pdf = InstanceType<typeof import("jspdf").jsPDF>;
type RGB = [number, number, number];

/** Equivalentes RGB de los tonos pastel de la aplicación. */
export const PDF_COLORS = {
  urineNormal: [172, 218, 166] as RGB,
  urineEscape: [104, 160, 112] as RGB,
  fecesEscape: [176, 134, 102] as RGB,
  fecesNormal: [243, 190, 140] as RGB,
  level: [240, 168, 160] as RGB,
  count: [196, 96, 94] as RGB,
  flow: [178, 40, 48] as RGB,
  sky: [120, 180, 228] as RGB,
  flowFill: [228, 189, 184] as RGB,
  illnessFill: [168, 209, 226] as RGB,
  sleep: [180, 158, 213] as RGB,
  meal: [240, 214, 110] as RGB,
  medication: [125, 185, 178] as RGB,
  grid: [228, 228, 232] as RGB,
  text: [70, 70, 80] as RGB,
};
const C = PDF_COLORS;
const SPH: [SphincterChartKey, string, RGB][] = [
  ["urineNormal", "Pis sin escape", C.urineNormal],
  ["urineEscape", "Pis con escape", C.urineEscape],
  ["fecesNormal", "Caca sin escape", C.fecesNormal],
  ["fecesEscape", "Caca con escape", C.fecesEscape],
];

const MARGIN = 40;

/** Añade una página con el mismo tamaño y la misma orientación que la actual. */
function addSamePage(doc: Pdf) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.addPage([w, h], w > h ? "landscape" : "portrait");
}

function ensure(doc: Pdf, y: number, need: number) {
  if (y + need > doc.internal.pageSize.getHeight() - 40) {
    addSamePage(doc);
    return 40;
  }
  return y;
}

function title(doc: Pdf, text: string, x: number, y: number) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(30, 40, 70);
  doc.text(text, x, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0);
}

function card(doc: Pdf, x: number, y: number, w: number, h: number, head?: { text: string; rgb: RGB }) {
  doc.setDrawColor(225, 225, 230);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w, h, 6, 6, "FD");
  if (head) {
    const tint = head.rgb.map((v) => Math.round(v * 0.25 + 255 * 0.75)) as RGB;
    doc.setFillColor(...tint);
    doc.roundedRect(x, y, w, 16, 6, 6, "F");
    doc.rect(x, y + 8, w, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(40);
    doc.text(head.text, x + w / 2, y + 11, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0);
  }
}

function grid(doc: Pdf, x: number, top: number, w: number, h: number, max: number, labels?: (v: number) => string, steps = 4) {
  doc.setLineWidth(0.4);
  doc.setDrawColor(...C.grid);
  doc.setFontSize(6.5);
  doc.setTextColor(...C.text);
  for (let i = 0; i <= steps; i++) {
    const v = (max / steps) * i;
    const yy = top + h - (i / steps) * h;
    doc.line(x, yy, x + w, yy);
    doc.text(labels ? labels(Math.round(v)) : String(Math.round(v * 10) / 10), x - 3, yy + 2, { align: "right" });
  }
  doc.setTextColor(0);
}

function xLabels(doc: Pdf, days: string[], x: number, slot: number, y: number, maxLabels = 14) {
  doc.setFontSize(6.5);
  doc.setTextColor(...C.text);
  const every = Math.max(1, Math.ceil(days.length / maxLabels));
  days.forEach((d, i) => {
    if (i % every === 0) doc.text(shortDay(d), x + i * slot + slot / 2, y, { align: "center" });
  });
  doc.setTextColor(0);
}

function polyline(doc: Pdf, pts: ([number, number] | null)[], rgb: RGB, width: number, dash?: number[], marker: "dot" | "ring" | "square" | "none" = "dot", smooth = false, baseline?: number, fillRgb: RGB = rgb) {
  doc.setDrawColor(...rgb);
  doc.setLineWidth(width);
  if (dash) doc.setLineDashPattern(dash, 0);
  const real = pts.filter((p): p is [number, number] => p !== null);
  const firstPoint = real[0];
  if (baseline !== undefined && real.length === 1 && firstPoint) {
    doc.saveGraphicsState();
    doc.setGState(new GState({ opacity: 0.3 }));
    doc.setFillColor(...fillRgb);
    doc.rect(firstPoint[0] - 2.2, firstPoint[1], 4.4, Math.max(0, baseline - firstPoint[1]), "F");
    doc.restoreGraphicsState();
  }
  if (smooth && real.length >= 2 && firstPoint) {
    const slopes = real.slice(1).map((p, i) => { const prev = real[i]; return prev ? (p[1] - prev[1]) / (p[0] - prev[0]) : 0; });
    const tangents = real.map((_, i) => {
      if (i === 0) return slopes[0] ?? 0;
      if (i === real.length - 1) return slopes[i - 1] ?? 0;
      const left = slopes[i - 1] ?? 0, right = slopes[i] ?? 0;
      return left * right <= 0 ? 0 : 2 * left * right / (left + right);
    });
    const segs: number[][] = [];
    for (let i = 1; i < real.length; i++) {
      const prev = real[i - 1], next = real[i];
      if (!prev || !next) continue;
      const dx = (next[0] - prev[0]) / 3;
      segs.push([dx, dx * (tangents[i - 1] ?? 0), 2 * dx, next[1] - prev[1] - dx * (tangents[i] ?? 0), next[0] - prev[0], next[1] - prev[1]]);
    }
    const lastPoint = real[real.length - 1];
    if (baseline !== undefined && lastPoint) {
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.3 }));
      doc.setFillColor(...fillRgb);
      doc.lines([...segs, [0, baseline - lastPoint[1]], [firstPoint[0] - lastPoint[0], 0]], firstPoint[0], firstPoint[1], [1, 1], "F", true);
      doc.restoreGraphicsState();
    }
    doc.lines(segs, firstPoint[0], firstPoint[1], [1, 1], "S", false);
  } else for (let i = 1; i < real.length; i++) { const prev = real[i - 1], next = real[i]; if (prev && next) doc.line(prev[0], prev[1], next[0], next[1]); }
  doc.setLineDashPattern([], 0);
  for (const [px, py] of real) {
    if (marker === "none") continue;
    if (marker === "square") { doc.setFillColor(...rgb); doc.rect(px - 2.2, py - 2.2, 4.4, 4.4, "F"); continue; }
    doc.setFillColor(...(marker === "ring" ? ([255, 255, 255] as RGB) : rgb));
    doc.setLineWidth(1);
    doc.circle(px, py, 2.3, marker === "ring" ? "FD" : "F");
  }
  doc.setLineWidth(0.5);
  doc.setDrawColor(0);
}

function legend(doc: Pdf, items: [string, RGB, "box" | "line" | "dash"][], x: number, y: number, maxW: number) {
  let lx = x;
  let ly = y;
  doc.setFontSize(7.5);
  doc.setTextColor(...C.text);
  for (const [label, rgb, kind] of items) {
    const w = doc.getTextWidth(label) + 22;
    if (lx + w > x + maxW) { lx = x; ly += 11; }
    if (kind === "box") { doc.setFillColor(...rgb); doc.roundedRect(lx, ly - 6, 8, 8, 1.5, 1.5, "F"); }
    else { doc.setDrawColor(...rgb); doc.setLineWidth(1.6); if (kind === "dash") doc.setLineDashPattern([2, 1.5], 0); doc.line(lx, ly - 2, lx + 10, ly - 2); doc.setLineDashPattern([], 0); }
    doc.text(label, lx + 12, ly);
    lx += w;
  }
  doc.setTextColor(0);
  doc.setLineWidth(0.5);
  return ly + 8;
}

const addDayPdf = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
const esDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Tramos de inicio a fin de cada regla y enfermedad, igual que en la gráfica conjunta de la app. */
function spansOf(entries: TimelineEntry[], lastDay: string) {
  const spans: { kind: "PERIOD" | "ILLNESS"; start: string; end: string; open: boolean; name: string }[] = [];
  const period = entries.filter((e) => e.kind === "PERIOD" && e.at).sort((a, b) => (a.at < b.at ? -1 : 1));
  let start: string | null = null;
  let last: string | null = null;
  for (const e of period) {
    const d = e.at.slice(0, 10);
    const phase = String(e.row["phase"] ?? "");
    if (phase === "START" || start === null) start = d;
    last = d;
    if (phase === "END") { spans.push({ kind: "PERIOD", start, end: d, open: false, name: "Regla" }); start = null; }
  }
  if (start && last) spans.push({ kind: "PERIOD", start, end: last, open: true, name: "Regla" });
  for (const ep of illnessChartEpisodes(entries)) {
    const last = ep.points.reduce((m, p) => (p.day > m ? p.day : m), ep.start);
    const end = ep.end ?? (lastDay > last ? lastDay : last);
    spans.push({ kind: "ILLNESS", start: ep.start, end, open: !ep.end, name: ep.name });
  }
  return spans;
}

/** Gráfica conjunta: mismo formato que en la app (barras, líneas de conducta, curvas clínicas con relleno inferior). */
function combined(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number, heading = "Gráfica conjunta") {
  const sph = new Map(sphincterChartSeries(entries).map((p) => [p.day, p]));
  const abc = new Map(behaviorChartSeries(entries).map((p) => [p.day, p]));
  const period = new Map(clinicalSeries(entries, "PERIOD").map((p) => [p.day, p.level]));
  const illness = new Map(clinicalSeries(entries, "ILLNESS").map((p) => [p.day, p.level]));
  const episodes = illnessChartEpisodes(entries);
  const medication = new Map<string, number>();
  for (const entry of entries.filter((e) => e.kind === "MEDICATION")) {
    const day = entry.at.slice(0, 10);
    medication.set(day, (medication.get(day) ?? 0) + 1);
  }
  const extras = [
    { name: "Descanso (h)", values: new Map(sleepSeries(entries).map((p) => [p.day, p.total])), max: 12, unit: "h", color: C.sleep },
    { name: "Comida (% comido)", values: new Map(mealSeries(entries).map((p) => [p.day, p.total])), max: 100, unit: "%", color: C.meal },
    { name: "Medicación (tomas)", values: medication, max: Math.max(1, ...medication.values()), unit: "", color: C.medication },
  ].filter((extra) => extra.values.size > 0);
  let all = [...new Set([...extras.flatMap((e) => [...e.values.keys()]), ...sph.keys(), ...abc.keys(), ...period.keys(), ...illness.keys(), ...episodes.flatMap((e) => [e.start, ...(e.end ? [e.end] : [])])])].sort();
  if (!all.length) return y;
  const lastDay = all[all.length - 1];
  if (!lastDay) return y;
  const spans = spansOf(entries, lastDay);
  const set = new Set(all);
  for (const sp of spans) for (let d = sp.start; d <= sp.end && d <= lastDay; d = addDayPdf(d)) set.add(d);
  all = [...set].sort();
  const days = all;
  const first = days[0];
  if (!first) return y;
  const visible = spans.filter((sp) => sp.end >= first);
  y = ensure(doc, y, 260);
  title(doc, heading, x, y);
  y += 12;
  doc.setFontSize(7.5);
  doc.setTextColor(...C.text);
  const descriptions = [
    ...(sph.size ? ["Barras: esfínteres."] : []),
    ...(period.size ? ["Curva roja: sangrado."] : []),
    ...(illness.size ? ["Curva azul: fiebre medida en ºC."] : []),
    ...(abc.size ? ["Conducta: suma de niveles y total."] : []),
    ...extras.map((extra) => `${extra.name}: eje 0–${extra.max}${extra.unit}.`),
    ...(spans.length ? ["I: inicio · F: fin."] : []),
  ];
  const desc = doc.splitTextToSize(descriptions.join(" "), width) as string[];
  doc.text(desc, x, y);
  y += desc.length * 9;
  doc.setTextColor(0);
  // Etiquetas de inicio y fin.
  let cx1 = x;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  for (const sp of visible) {
    const t = `${sp.name}: inicio ${esDate(sp.start)} · ${sp.open ? "en curso" : `fin ${esDate(sp.end)}`}`;
    const w = doc.getTextWidth(t) + 10;
    if (cx1 + w > x + width) { cx1 = x; y += 13; }
    const rgb = sp.kind === "PERIOD" ? C.flow : C.sky;
    doc.setFillColor(...(rgb.map((v) => Math.round(v * 0.15 + 255 * 0.85)) as RGB));
    doc.roundedRect(cx1, y, w, 11, 5.5, 5.5, "F");
    doc.setTextColor(40);
    doc.text(t, cx1 + 5, y + 7.8);
    cx1 += w + 4;
  }
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0);
  if (visible.length) y += 16;
  const h = 160;
  card(doc, x, y, width, h + 72);
  const px = x + 28;
  const pw = width - 92 - extras.length * 28;
  const top = y + 20;
  const leftMax = Math.max(3, ...days.map((d) => { const p = sph.get(d); return p ? Math.max(p.urineNormal, p.urineEscape, p.fecesNormal, p.fecesEscape) : 0; }), ...days.map((d) => period.get(d) ?? 0));
  const leftTop = Math.ceil(leftMax / 4) * 4;
  const rightMax = Math.ceil(Math.max(4, ...days.map((d) => { const p = abc.get(d); return p ? Math.max(p.total, p.count) : 0; })) / 4) * 4;
  const feverMin = (illness.size ? Math.min(...illness.values()) : 36) - 0.5;
  const feverMax = (illness.size ? Math.max(...illness.values()) : 37) + 0.5;
  const feverY = (v: number) => top + h - (v - feverMin) / (feverMax - feverMin) * h;
  const slot = pw / days.length;
  const cx = (i: number) => px + i * slot + slot / 2;
  const periodPoints = periodChartEpisodes(entries).map((episode) => episode.points.filter((p) => days.includes(p.day)).map((p): [number, number] => [cx(days.indexOf(p.day)), top + h - p.level / leftTop * h]));
  const illnessPoints = episodes.map((e) => e.points.filter((p) => days.includes(p.day)).map((p): [number, number] => [cx(days.indexOf(p.day)), feverY(p.level)]));
  for (const points of periodPoints) polyline(doc, points, C.flow, 1.6, undefined, "none", true, top + h, C.flowFill);
  for (const points of illnessPoints) polyline(doc, points, C.sky, 1.8, undefined, "none", true, top + h, C.illnessFill);
  grid(doc, px, top, pw, h, leftTop, !sph.size && !period.size ? () => "" : undefined);
  doc.setFontSize(6.5);
  doc.setTextColor(...C.count);
  if (abc.size) for (let i = 0; i <= 4; i++) doc.text(String(Math.round((rightMax / 4) * i)), px + pw + 3, top + h - (i / 4) * h + 2);
  doc.setTextColor(0);
  const nBars = 4;
  const bw = Math.min(9, (slot * 0.8) / nBars);
  days.forEach((d, i) => {
    const p = sph.get(d);
    const start = px + i * slot + (slot - bw * nBars) / 2;
    const vals: [number, RGB][] = [...SPH.map(([k, , rgb]) => [p ? p[k] : 0, rgb] as [number, RGB])];
    vals.forEach(([v, rgb], j) => {
      if (!v) return;
      const bh = (v / leftTop) * h;
      doc.setFillColor(...rgb);
      doc.roundedRect(start + j * bw + 0.3, top + h - bh, bw - 0.6, bh, 1.5, 1.5, "F");
    });
  });
  polyline(doc, days.map((d, i) => (abc.get(d) ? [cx(i), top + h - ((abc.get(d)?.count ?? 0) / rightMax) * h] : null)), C.count, 1.4, [4, 2.5], "ring");
  polyline(doc, days.map((d, i) => (abc.get(d) ? [cx(i), top + h - ((abc.get(d)?.total ?? 0) / rightMax) * h] : null)), C.level, 1.8, undefined, "dot");
  for (const points of periodPoints) polyline(doc, points, C.flow, 1.6, undefined, "square", true);
  for (const points of illnessPoints) polyline(doc, points, C.sky, 1.8, undefined, "square", true);
  for (const kind of ["PERIOD"] as const) {
    for (const p of clinicalSeries(entries, kind)) {
      if ((!p.start && !p.end) || !days.includes(p.day)) continue;
      const xx = cx(days.indexOf(p.day));
      const yy = top + h - p.level / leftTop * h;
      doc.setFillColor(...(kind === "PERIOD" ? C.flow : C.sky));
      doc.rect(xx - 5, yy - 5, 10, 10, "F");
      doc.setFontSize(7); doc.setTextColor(20);
      doc.text(p.start && p.end ? "I/F" : p.start ? "I" : "F", xx, yy + 2, { align: "center" });
    }
  }
  if (illness.size) {
    doc.setFontSize(6);
    for (let i = 0; i <= 4; i++) doc.text(`${(feverMin + (feverMax - feverMin) * i / 4).toFixed(1)} ºC`, px + pw + 30, top + h - i / 4 * h + 2);
  }
  for (const episode of episodes) {
    const markers = episode.end === episode.start ? [[episode.start, "I/F"]] : [[episode.start, "I"], ...(episode.end ? [[episode.end, "F"]] : [])];
    for (const [day, mark] of markers) {
      if (!day || !mark || !days.includes(day)) continue;
      const xx = cx(days.indexOf(day));
      doc.setFillColor(...C.sky);
      doc.rect(xx - 4, top + h + 15, 8, 8, "F");
      doc.setTextColor(...C.text); doc.setFontSize(6);
      doc.text(mark, xx, top + h + 20.5, { align: "center" });
    }
  }
  extras.forEach((extra, index) => {
    const pts = days.map((day, i): [number, number] | null => {
      const value = extra.values.get(day);
      return value === undefined ? null : [cx(i), top + h - Math.min(value, extra.max) / extra.max * h];
    });
    polyline(doc, pts, extra.color, 1.6, [2, 3], "dot", true);
    doc.setTextColor(...extra.color); doc.setFontSize(6);
    for (let i = 0; i <= 4; i++) doc.text(`${Math.round(extra.max * i / 4)}${extra.unit}`, px + pw + 62 + index * 28, top + h - i / 4 * h + 2);
    doc.setTextColor(0);
  });
  xLabels(doc, days, px, slot, top + h + 9, 16);
  const items: [string, RGB, "box" | "line" | "dash"][] = [];
  if (episodes.length) items.push(["Enfermedad: fechas I/F", C.sky, "box"]);
  if (illness.size) items.push(["Fiebre medida (ºC)", C.sky, "line"]);
  if (sph.size) items.push(...SPH.map(([, n, rgb]) => [n, rgb, "box"] as [string, RGB, "box"]));
  if (abc.size) items.push(["Conducta: total", C.count, "dash"], ["Conducta: suma de niveles", C.level, "line"]);
  if (period.size) items.push(["Menstruación (sangrado 1-3)", C.flow, "line"]);
  items.push(...extras.map((extra) => [extra.name, extra.color, "dash"] as [string, RGB, "dash"]));
  legend(doc, items, x + 10, top + h + 36, width - 20);
  return y + h + 72 + 18;
}

/** Opción 3: calendario mensual de intensidad de conducta. */
function calendar(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  const months = behaviorCalendar(entries);
  for (const m of months) {
    const rows = m.weeks.length;
    const recordLines = Math.max(0, ...m.weeks.flat().map((cell) => cell ? calendarRecordCounts(cell).length : 0));
    const cellH = 34 + recordLines * 8;
    y = ensure(doc, y, 44 + rows * cellH);
    title(doc, `Calendario · ${m.title}`, x, y);
    y += 8;
    const cw = width / 7;
    doc.setFillColor(236, 238, 243);
    doc.rect(x, y, width, 13, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"].forEach((d, i) => doc.text(d, x + i * cw + cw / 2, y + 9, { align: "center" }));
    doc.setFont("helvetica", "normal");
    y += 13;
    m.weeks.forEach((week, r) => {
      week.forEach((c, i) => {
        const cx0 = x + i * cw;
        const cy0 = y + r * cellH;
        const mix = [0, 0.15, 0.3, 0.48, 0.68, 0.9][c?.level ?? 0] ?? 0;
        const rgb = C.count.map((v) => Math.round(v * mix + 255 * (1 - mix))) as RGB;
        doc.setFillColor(...(c ? rgb : ([248, 248, 250] as RGB)));
        doc.setDrawColor(225, 225, 230);
        doc.rect(cx0, cy0, cw, cellH, "FD");
        if (!c) return;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.text(String(Number(c.day.slice(8))), cx0 + 3, cy0 + 9);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        if (c.count) doc.text(`S:${c.total} C:${c.count}`, cx0 + 3, cy0 + 16);
        const recordColors: Partial<Record<TimelineEntry["kind"], RGB>> = { ABC: C.count, SLEEP: C.sleep, MEAL: C.meal, SPHINCTER: C.urineNormal, PERIOD: C.flow, ILLNESS: C.sky, MEDICATION: C.medication };
        calendarRecordCounts(c).forEach((record, index) => {
          const yy = cy0 + 23 + index * 8;
          doc.setFillColor(...(recordColors[record.kind] ?? C.sky));
          doc.rect(cx0 + 3, yy - 5, 5, 5, "F");
          doc.setFontSize(6.5);
          doc.text(`${record.short} ${record.value}`, cx0 + 10, yy);
        });
        const sq: [RGB, number | string, boolean][] = [];
        if (c.period) sq.push([C.flow, episodeMark(c.periodStart, c.periodEnd), c.periodStart || c.periodEnd]);
        if (c.illness) sq.push([C.sky, episodeMark(c.illnessStart, c.illnessEnd), c.illnessStart || c.illnessEnd]);
        if (c.urine) sq.push([C.urineNormal, c.urine, false]);
        if (c.feces) sq.push([C.fecesNormal, c.feces, false]);
        if (c.escapes) sq.push([C.fecesEscape, c.escapes, false]);
        let sx = cx0 + 2;
        for (const [col, n, edge] of sq) {
          const big = typeof n === "string";
          const s = big ? 11 : 5.5;
          doc.setFillColor(...col);
          doc.setDrawColor(...(edge ? ([60, 60, 70] as RGB) : ([200, 200, 205] as RGB)));
          doc.setLineWidth(edge ? 0.8 : 0.3);
          doc.roundedRect(sx, cy0 + cellH - 2 - s, s, s, 0.8, 0.8, "FD");
          if (n) { doc.setFont("helvetica", "bold"); doc.setFontSize(big ? 8.5 : 4.5); doc.setTextColor(30, 30, 40); doc.text(String(n), sx + s / 2, cy0 + cellH - 2 - s / 2 + (big ? 3 : 1.6), { align: "center" }); doc.setFont("helvetica", "normal"); doc.setTextColor(0); }
          sx += s + 1;
        }
        doc.setLineWidth(0.2);
      });
    });
    y += rows * cellH + 10;
    doc.setFontSize(7.5);
    doc.setTextColor(...C.text);
    const note = doc.splitTextToSize("Conducta S: suma de niveles, C: total (más oscuro = más intensidad). El número de cada cuadrado es la cantidad de registros; I = inicio, M = días del medio, F = final.", width) as string[];
    doc.text(note, x, y);
    y += (note.length - 1) * 9 + 16;
    const selected = new Set(entries.map((e) => e.kind));
    const calendarLegend: [string, RGB, "box"][] = [];
    if (selected.has("SLEEP")) calendarLegend.push(["Descanso", C.sleep, "box"]);
    if (selected.has("MEAL")) calendarLegend.push(["Comida", C.meal, "box"]);
    if (selected.has("MEDICATION")) calendarLegend.push(["Medicación", C.medication, "box"]);
    if (selected.has("PERIOD")) calendarLegend.push(["Menstruación", C.flow, "box"]);
    if (selected.has("ILLNESS")) calendarLegend.push(["Enfermedad", C.sky, "box"]);
    if (selected.has("SPHINCTER")) calendarLegend.push(["Pis", C.urineNormal, "box"], ["Caca", C.fecesNormal, "box"], ["Escapes", C.fecesEscape, "box"]);
    y = legend(doc, calendarLegend, x, y, width);
    doc.setTextColor(0);
    y += 18;
  }
  return y;
}

/** Las vistas modernas de gráficas para los informes en PDF: la conjunta, en apaisado. */
export function drawModernCharts(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number, header?: (doc: Pdf, x: number, y: number, width: number) => number) {
  // Con cabecera: la gráfica comparte página con el título del documento, sin una hoja solo para él.
  const moveHeader = !!header && doc.getNumberOfPages() === 1 && !!entries.length;
  doc.addPage("a4", "landscape");
  if (moveHeader) doc.deletePage(1);
  const chartWidth = doc.internal.pageSize.getWidth() - MARGIN * 2;
  const top = moveHeader && header ? header(doc, MARGIN, MARGIN, chartWidth) : MARGIN;
  const drawn = combined(doc, entries, MARGIN, top, chartWidth);
  if (drawn === top && !moveHeader) doc.deletePage(doc.getNumberOfPages());
  const kinds = individualChartKinds(entries);
  if (kinds.length > 1) {
    for (const kind of kinds) {
      doc.addPage("a4", "landscape");
      const end = combined(doc, entries.filter((e) => e.kind === kind), MARGIN, MARGIN, chartWidth, `Gráfica · ${KIND_LABEL[kind]}`);
      if (end === MARGIN) doc.deletePage(doc.getNumberOfPages());
    }
  }
  doc.addPage("a4", "landscape");
  return calendar(doc, entries, MARGIN, MARGIN, chartWidth);
}

/** Solo la gráfica conjunta, para incrustarla como imagen en el Excel. */
export function drawCombinedOnly(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number, heading?: string) {
  return combined(doc, entries, x, y, width, heading);
}

const INDIVIDUAL_ORDER: TimelineEntry["kind"][] = ["ABC", "SPHINCTER", "PERIOD", "ILLNESS", "SLEEP", "MEAL", "MEDICATION"];
/** Fichas con datos que tienen gráfica individual, en orden fijo. */
export function individualChartKinds(entries: TimelineEntry[]) {
  const present = new Set(entries.map((e) => e.kind));
  return INDIVIDUAL_ORDER.filter((k) => present.has(k));
}
