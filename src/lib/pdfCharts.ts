import type { TimelineEntry } from "./logs";
import { behaviorChartSeries } from "./behaviorChart";
import { sphincterChartSeries, type SphincterChartKey } from "./sphincterChart";
import { behaviorCalendar, ILLNESS_LEVELS, panelSeries, shortDay } from "./chartViews";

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

function polyline(doc: Pdf, pts: ([number, number] | null)[], rgb: RGB, width: number, dash?: number[], marker: "dot" | "ring" | "square" | "none" = "dot") {
  doc.setDrawColor(...rgb);
  doc.setLineWidth(width);
  if (dash) doc.setLineDashPattern(dash, 0);
  const real = pts.filter((p): p is [number, number] => p !== null);
  for (let i = 1; i < real.length; i++) doc.line(real[i - 1]![0], real[i - 1]![1], real[i]![0], real[i]![1]);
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

/** Opción 1: barras de esfínteres (escala izquierda) y líneas de conducta (escala derecha). */
function combined(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  const sph = new Map(sphincterChartSeries(entries).map((p) => [p.day, p]));
  const abc = new Map(behaviorChartSeries(entries).map((p) => [p.day, p]));
  const flow: Record<string, number> = { LIGHT: 1, MEDIUM: 2, HEAVY: 3 };
  const period = new Map<string, number>();
  for (const e of entries) if (e.kind === "PERIOD" && e.at) period.set(e.at.slice(0, 10), Math.max(period.get(e.at.slice(0, 10)) ?? 0, flow[String(e.row["flow"] ?? "")] ?? 0));
  const days = [...new Set([...sph.keys(), ...abc.keys(), ...period.keys()])].sort().slice(-31);
  if (!days.length) return y;
  y = ensure(doc, y, 230);
  title(doc, "Gráfica combinada", x, y);
  y += 8;
  const h = 150;
  card(doc, x, y, width, h + 62);
  const px = x + 26;
  const pw = width - 52;
  const top = y + 12;
  const leftMax = Math.max(3, ...days.map((d) => { const p = sph.get(d); return p ? Math.max(p.urineNormal, p.urineEscape, p.fecesNormal, p.fecesEscape) : 0; }), ...days.map((d) => period.get(d) ?? 0));
  const leftTop = Math.ceil(leftMax / 4) * 4;
  const rightMax = Math.ceil(Math.max(4, ...days.map((d) => { const p = abc.get(d); return p ? Math.max(p.total, p.count) : 0; })) / 4) * 4;
  grid(doc, px, top, pw, h, leftTop);
  doc.setFontSize(6.5);
  doc.setTextColor(...C.count);
  for (let i = 0; i <= 4; i++) doc.text(String(Math.round((rightMax / 4) * i)), px + pw + 3, top + h - (i / 4) * h + 2);
  doc.setTextColor(0);
  const slot = pw / days.length;
  const bw = Math.min(9, (slot * 0.78) / 4);
  days.forEach((d, i) => {
    const p = sph.get(d);
    if (!p) return;
    const start = px + i * slot + (slot - bw * 4) / 2;
    SPH.forEach(([k, , rgb], j) => {
      const v = p[k];
      if (!v) return;
      const bh = (v / leftTop) * h;
      doc.setFillColor(...rgb);
      doc.roundedRect(start + j * bw + 0.3, top + h - bh, bw - 0.6, bh, 1.2, 1.2, "F");
    });
  });
  const cx = (i: number) => px + i * slot + slot / 2;
  polyline(doc, days.map((d, i) => (abc.has(d) ? [cx(i), top + h - (abc.get(d)!.total / rightMax) * h] : null)), C.level, 1.8, undefined, "dot");
  polyline(doc, days.map((d, i) => (abc.has(d) ? [cx(i), top + h - (abc.get(d)!.count / rightMax) * h] : null)), C.count, 1.4, [3, 2], "ring");
  polyline(doc, days.map((d, i) => (period.has(d) ? [cx(i), top + h - (period.get(d)! / leftTop) * h] : null)), C.flow, 1.4, [4, 2], "square");
  xLabels(doc, days, px, slot, top + h + 9, 16);
  const items: [string, RGB, "box" | "line" | "dash"][] = [
    ...SPH.map(([, n, rgb]) => [n, rgb, "box"] as [string, RGB, "box"]),
    ["Suma de niveles", C.level, "line"],
    ["Total de conductas", C.count, "dash"],
  ];
  if (period.size) items.push(["Sangrado (1-3)", C.flow, "dash"]);
  legend(doc, items, x + 10, top + h + 24, width - 20);
  return y + h + 62 + 18;
}

/** Opción 2: tres paneles alineados por fecha. */
function panels(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  const data = panelSeries(entries).slice(-31);
  if (!data.length) return y;
  const has = { abc: data.some((p) => p.abcCount), period: data.some((p) => p.period != null), illness: data.some((p) => p.illness != null) };
  const list = [has.abc && "abc", has.period && "period", has.illness && "illness"].filter(Boolean) as ("abc" | "period" | "illness")[];
  if (!list.length) return y;
  y = ensure(doc, y, 175);
  title(doc, "Panel por ficha", x, y);
  y += 8;
  const gap = 8;
  const w = (width - gap * (list.length - 1)) / list.length;
  const h = 150;
  const days = data.map((p) => p.day);
  list.forEach((k, idx) => {
    const cx0 = x + idx * (w + gap);
    const head = k === "abc" ? { text: "Conducta", rgb: C.count } : k === "period" ? { text: "Menstruación", rgb: C.flow } : { text: "Enfermedad", rgb: C.sky };
    card(doc, cx0, y, w, h, head);
    const left = k === "illness" ? 40 : 18;
    const px = cx0 + left;
    const pw = w - left - 8;
    const top = y + 24;
    const ph = h - 58;
    const slot = pw / days.length;
    const at = (i: number) => px + i * slot + slot / 2;
    if (k === "abc") {
      const max = Math.ceil(Math.max(4, ...data.map((p) => Math.max(p.abcLevel ?? 0, p.abcCount ?? 0))) / 4) * 4;
      grid(doc, px, top, pw, ph, max);
      polyline(doc, data.map((p, i) => (p.abcLevel != null ? [at(i), top + ph - (p.abcLevel / max) * ph] : null)), C.level, 1.6);
      polyline(doc, data.map((p, i) => (p.abcCount != null ? [at(i), top + ph - (p.abcCount / max) * ph] : null)), C.count, 1.2, [3, 2], "ring");
      legend(doc, [["Suma de niveles", C.level, "line"], ["Total", C.count, "dash"]], cx0 + 8, y + h - 8, w - 16);
    } else if (k === "period") {
      grid(doc, px, top, pw, ph, 3, undefined, 3);
      doc.setDrawColor(...C.flow);
      doc.setLineWidth(1.6);
      let prev: [number, number] | null = null;
      data.forEach((p, i) => {
        const yy = top + ph - ((p.period ?? 0) / 3) * ph;
        const x1 = px + i * slot;
        if (prev) doc.line(prev[0], prev[1], x1, prev[1]), doc.line(x1, prev[1], x1, yy);
        doc.line(x1, yy, x1 + slot, yy);
        prev = [x1 + slot, yy];
      });
      doc.setLineWidth(0.5);
      legend(doc, [["Sangrado (nivel)", C.flow, "line"]], cx0 + 8, y + h - 8, w - 16);
    } else {
      grid(doc, px, top, pw, ph, 3, (v) => ILLNESS_LEVELS[v] ?? "", 3);
      polyline(doc, data.map((p, i) => (p.illness != null ? [at(i), top + ph - (p.illness / 3) * ph] : null)), C.sky, 1.6);
      legend(doc, [["Estado de enfermedad", C.sky, "line"]], cx0 + 8, y + h - 8, w - 16);
    }
    xLabels(doc, days, px, slot, top + ph + 9, list.length === 1 ? 14 : 5);
  });
  return y + h + 18;
}

/** Opción 3: calendario mensual de intensidad de conducta. */
function calendar(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  const months = behaviorCalendar(entries).slice(-3);
  for (const m of months) {
    const rows = m.weeks.length;
    const cellH = 26;
    y = ensure(doc, y, 44 + rows * cellH);
    title(doc, `Calendario de intensidad · ${m.title}`, x, y);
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
        if (c.count) { doc.setFontSize(7); doc.text(`S: ${c.total}  C: ${c.count}`, cx0 + 3, cy0 + 20); }
      });
    });
    y += rows * cellH + 10;
    doc.setFontSize(7.5);
    doc.setTextColor(...C.text);
    doc.text("S: suma de niveles · C: total de conductas · más oscuro = más intensidad", x, y);
    doc.setTextColor(0);
    y += 18;
  }
  return y;
}

/** Las tres vistas modernas de gráficas para los informes en PDF. */
export function drawModernCharts(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  y = combined(doc, entries, x, y, width);
  y = panels(doc, entries, x, y, width);
  y = calendar(doc, entries, x, y, width);
  return y;
}
