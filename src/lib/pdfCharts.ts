import type { TimelineEntry } from "./logs";
import { behaviorChartSeries } from "./behaviorChart";
import { sphincterChartSeries, type SphincterChartKey } from "./sphincterChart";
import { behaviorCalendar, ILLNESS_LEVELS, shortDay } from "./chartViews";

type Pdf = InstanceType<typeof import("jspdf").jsPDF>;
type RGB = [number, number, number];

/** Equivalentes RGB de los tonos pastel de la aplicación. */
const C = {
  urineNormal: [172, 218, 166] as RGB,
  urineEscape: [104, 160, 112] as RGB,
  fecesEscape: [176, 134, 102] as RGB,
  fecesNormal: [243, 190, 140] as RGB,
  level: [240, 168, 160] as RGB,
  count: [196, 96, 94] as RGB,
  flow: [178, 40, 48] as RGB,
  sky: [120, 180, 228] as RGB,
  grid: [228, 228, 232] as RGB,
  text: [70, 70, 80] as RGB,
};
const SPH: [SphincterChartKey, string, RGB][] = [
  ["urineNormal", "Pis sin escape", C.urineNormal],
  ["urineEscape", "Pis con escape", C.urineEscape],
  ["fecesNormal", "Caca sin escape", C.fecesNormal],
  ["fecesEscape", "Caca con escape", C.fecesEscape],
];

function ensure(doc: Pdf, y: number, need: number) {
  if (y + need > doc.internal.pageSize.getHeight() - 40) {
    doc.addPage();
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

function polyline(doc: Pdf, pts: ([number, number] | null)[], rgb: RGB, width: number, dash?: number[], marker: "dot" | "ring" | "square" | "none" = "dot", smooth = false) {
  doc.setDrawColor(...rgb);
  doc.setLineWidth(width);
  if (dash) doc.setLineDashPattern(dash, 0);
  const real = pts.filter((p): p is [number, number] => p !== null);
  if (smooth && real.length > 2) {
    const segs: number[][] = [];
    for (let i = 1; i < real.length; i++) {
      const p0 = real[i - 2] ?? real[i - 1]!, p1 = real[i - 1]!, p2 = real[i]!, p3 = real[i + 1] ?? p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      segs.push([c1[0]! - p1[0], c1[1]! - p1[1], c2[0]! - p1[0], c2[1]! - p1[1], p2[0] - p1[0], p2[1] - p1[1]]);
    }
    doc.lines(segs, real[0]![0], real[0]![1], [1, 1], "S", false);
  } else for (let i = 1; i < real.length; i++) doc.line(real[i - 1]![0], real[i - 1]![1], real[i]![0], real[i]![1]);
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
  for (const e of entries) {
    if (e.kind !== "ILLNESS" || !e.at) continue;
    const st = e.at.slice(0, 10);
    const endRaw = String(e.row["illness_end"] ?? "");
    const end = endRaw ? endRaw.slice(0, 10) : lastDay > st ? lastDay : st;
    spans.push({ kind: "ILLNESS", start: st, end, open: !endRaw, name: String(e.row["illness"] ?? "") || "Enfermedad" });
  }
  return spans;
}

/** Gráfica conjunta: mismo formato que en la app (barras, líneas de conducta, sangrado y franjas de inicio a fin). */
function combined(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  const sph = new Map(sphincterChartSeries(entries).map((p) => [p.day, p]));
  const abc = new Map(behaviorChartSeries(entries).map((p) => [p.day, p]));
  const flow: Record<string, number> = { LIGHT: 1, MEDIUM: 2, HEAVY: 3 };
  const period = new Map<string, number>();
  const illness = new Map<string, number>();
  for (const e of entries) {
    if (!e.at) continue;
    const d = e.at.slice(0, 10);
    if (e.kind === "PERIOD") period.set(d, Math.max(period.get(d) ?? 0, flow[String(e.row["flow"] ?? "")] ?? 0));
    if (e.kind === "ILLNESS") {
      const f = Number(e.row["fever"]);
      illness.set(d, Math.max(illness.get(d) ?? 0, Number.isFinite(f) && f > 0 ? Number((f - 36).toFixed(1)) : 1));
    }
  }
  let all = [...new Set([...sph.keys(), ...abc.keys(), ...period.keys(), ...illness.keys()])].sort();
  if (!all.length) return y;
  const lastDay = all[all.length - 1]!;
  const spans = spansOf(entries, lastDay);
  const set = new Set(all);
  for (const sp of spans) for (let d = sp.start; d <= sp.end && d <= lastDay; d = addDayPdf(d)) set.add(d);
  all = [...set].sort();
  const days = all.slice(-31);
  const first = days[0]!;
  const visible = spans.filter((sp) => sp.end >= first);
  y = ensure(doc, y, 260);
  title(doc, "Gráfica conjunta", x, y);
  y += 12;
  doc.setFontSize(7.5);
  doc.setTextColor(...C.text);
  const desc = doc.splitTextToSize("Barras: registros del día (escala izquierda). Líneas rojas: suma de niveles y total de conductas (escala derecha). Línea discontinua oscura: sangrado. Franjas: de inicio a fin de la regla (rosa) y de cada enfermedad (azul).", width) as string[];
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
  const pw = width - 56;
  const top = y + 20;
  const leftMax = Math.max(3, ...days.map((d) => { const p = sph.get(d); return p ? Math.max(p.urineNormal, p.urineEscape, p.fecesNormal, p.fecesEscape) : 0; }), ...days.map((d) => Math.max(period.get(d) ?? 0, illness.get(d) ?? 0)));
  const leftTop = Math.ceil(leftMax / 4) * 4;
  const rightMax = Math.ceil(Math.max(4, ...days.map((d) => { const p = abc.get(d); return p ? Math.max(p.total, p.count) : 0; })) / 4) * 4;
  const slot = pw / days.length;
  const cx = (i: number) => px + i * slot + slot / 2;
  const idx = (d: string) => (d < first ? 0 : Math.max(0, days.indexOf(d > lastDay ? lastDay : d)));
  // Franjas.
  for (const sp of visible) {
    const rgb = sp.kind === "PERIOD" ? C.flow : C.sky;
    const i1 = idx(sp.start);
    const i2 = idx(sp.end);
    doc.setFillColor(...(rgb.map((v) => Math.round(v * 0.1 + 255 * 0.9)) as RGB));
    doc.rect(cx(i1), top, Math.max(1, cx(i2) - cx(i1)), h, "F");
  }
  grid(doc, px, top, pw, h, leftTop);
  doc.setFontSize(6.5);
  doc.setTextColor(...C.count);
  for (let i = 0; i <= 4; i++) doc.text(String(Math.round((rightMax / 4) * i)), px + pw + 3, top + h - (i / 4) * h + 2);
  doc.setTextColor(0);
  for (const sp of visible) {
    const rgb = sp.kind === "PERIOD" ? C.flow : C.sky;
    const marks: [string, string][] = [];
    if (sp.start >= first) marks.push([sp.start, "Inicio"]);
    if (!sp.open) marks.push([sp.end, "Fin"]);
    for (const [d, t] of marks) {
      const xx = cx(idx(d));
      doc.setDrawColor(...rgb);
      doc.setLineWidth(1.4);
      if (t === "Fin") doc.setLineDashPattern([3, 2], 0);
      doc.line(xx, top, xx, top + h);
      doc.setLineDashPattern([], 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(40);
      doc.text(t, xx, top - 3, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setTextColor(0);
    }
  }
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
  polyline(doc, days.map((d, i) => (abc.has(d) ? [cx(i), top + h - (abc.get(d)!.count / rightMax) * h] : null)), C.count, 1.4, [4, 2.5], "ring");
  polyline(doc, days.map((d, i) => (abc.has(d) ? [cx(i), top + h - (abc.get(d)!.total / rightMax) * h] : null)), C.level, 1.8, undefined, "dot");
  polyline(doc, days.map((d, i) => (period.has(d) ? [cx(i), top + h - (period.get(d)! / leftTop) * h] : null)), C.flow, 1.6, [4, 2.5], "square", true);
  polyline(doc, days.map((d, i) => (illness.has(d) ? [cx(i), top + h - (illness.get(d)! / leftTop) * h] : null)), C.sky, 1.8, undefined, "dot", true);
  xLabels(doc, days, px, slot, top + h + 9, 16);
  const items: [string, RGB, "box" | "line" | "dash"][] = [];
  if (illness.size) items.push(["Enfermedad (fiebre: grados sobre 36 ºC)", C.sky, "line"]);
  items.push(...SPH.map(([, n, rgb]) => [n, rgb, "box"] as [string, RGB, "box"]));
  items.push(["Conducta: total", C.count, "dash"], ["Conducta: suma de niveles", C.level, "line"]);
  if (period.size) items.push(["Menstruación (sangrado 1-3)", C.flow, "dash"]);
  legend(doc, items, x + 10, top + h + 24, width - 20);
  return y + h + 72 + 18;
}

/** Opción 3: calendario mensual de intensidad de conducta. */
function calendar(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  const months = behaviorCalendar(entries).slice(-3);
  for (const m of months) {
    const rows = m.weeks.length;
    const cellH = 26;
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
        const mix = [0, 0.15, 0.3, 0.48, 0.68, 0.9][c?.level ?? 0]!;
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
        const sq: [RGB, number | string, boolean][] = [];
        if (c.period) sq.push([C.flow, c.periodStart ? "I" : c.periodEnd ? "F" : c.periodN, c.periodStart || c.periodEnd]);
        if (c.illness) sq.push([C.sky, c.illnessStart ? "I" : c.illnessEnd ? "F" : c.illnessN, c.illnessStart || c.illnessEnd]);
        if (c.urine) sq.push([C.urineNormal, c.urine, false]);
        if (c.feces) sq.push([C.fecesNormal, c.feces, false]);
        if (c.escapes) sq.push([C.fecesEscape, c.escapes, false]);
        let sx = cx0 + 2;
        for (const [col, n, big] of sq) {
          const s = big ? 7.5 : 5.5;
          doc.setFillColor(...col);
          doc.setDrawColor(...(big ? ([60, 60, 70] as RGB) : ([200, 200, 205] as RGB)));
          doc.setLineWidth(big ? 0.8 : 0.3);
          doc.roundedRect(sx, cy0 + cellH - 2 - s, s, s, 0.8, 0.8, "FD");
          if (n) { doc.setFont("helvetica", "bold"); doc.setFontSize(big ? 5.5 : 4.5); doc.setTextColor(30, 30, 40); doc.text(String(n), sx + s / 2, cy0 + cellH - 2 - s / 2 + 1.6, { align: "center" }); doc.setFont("helvetica", "normal"); doc.setTextColor(0); }
          sx += s + 1;
        }
        doc.setLineWidth(0.2);
      });
    });
    y += rows * cellH + 10;
    doc.setFontSize(7.5);
    doc.setTextColor(...C.text);
    const note = doc.splitTextToSize("Conducta S: suma de niveles, C: total (más oscuro = más intensidad). El número de cada cuadrado es la cantidad de registros; cuadrado grande con borde = inicio o fin.", width) as string[];
    doc.text(note, x, y);
    y += (note.length - 1) * 9 + 6;
    legend(doc, [["Menstruación", C.flow, "box"], ["Enfermedad", C.sky, "box"], ["Pis", C.urineNormal, "box"], ["Caca", C.fecesNormal, "box"], ["Escapes", C.fecesEscape, "box"]], x, y, width);
    y += 8;
    doc.setTextColor(0);
    y += 18;
  }
  return y;
}

/** Las tres vistas modernas de gráficas para los informes en PDF. */
export function drawModernCharts(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  y = combined(doc, entries, x, y, width);
  y = calendar(doc, entries, x, y, width);
  return y;
}
