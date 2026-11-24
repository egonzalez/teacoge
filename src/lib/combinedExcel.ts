import { buildSheets, fileBase } from "./export";
import { behaviorCalendar, addDay } from "./chartViews";
import { behaviorChartSeries } from "./behaviorChart";
import { sphincterChartSeries } from "./sphincterChart";
import { clinicalSeries, illnessChartEpisodes, periodEpisodes } from "./clinicalCharts";
import { findPatterns } from "./patterns";
import { KIND_LABEL, type TimelineEntry } from "./logs";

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

export async function exportCombinedExcel(patientName: string, rangeLabel: string, entries: TimelineEntry[]) {
  const sheets = buildSheets(entries);
  if (!sheets.length) throw new Error("No hay registros que exportar");
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  const head = (t: string) => [[`${patientName} · ${t}`], [`Periodo: ${rangeLabel} · Generado el ${new Date().toLocaleDateString("es-ES")}`], []];

  // 1. Registros: todas las fichas en una sola hoja
  const cols = ["Ficha", ...new Set(sheets.flatMap((s) => s.rows.flatMap((r) => Object.keys(r))))];
  const all = sheets.flatMap((s) => s.rows.map((r) => ({ Ficha: KIND_LABEL[s.kind], ...r })));
  const ws1 = XLSX.utils.aoa_to_sheet(head("Todos los registros"));
  XLSX.utils.sheet_add_json(ws1, all, { origin: "A4", header: cols });
  ws1["!cols"] = cols.map((c) => ({ wch: c === "Ficha" ? 14 : 20 }));
  XLSX.utils.book_append_sheet(book, ws1, "Registros");

  // 2. Calendario: un bloque por mes, semanas de lunes a domingo
  const cal: (string | null)[][] = head("Calendario");
  for (const m of behaviorCalendar(entries)) {
    cal.push([m.title], WEEK);
    for (const w of m.weeks) {
      cal.push(w.map((c) => {
        if (!c) return "";
        const parts = [String(+c.day.slice(8, 10))];
        if (c.count) parts.push(`Conducta: ${c.count} (nivel ${c.total})`);
        if (c.urine || c.feces) parts.push(`Pis ${c.urine} · Caca ${c.feces}${c.escapes ? ` · Escapes ${c.escapes}` : ""}`);
        if (c.period || c.periodN) parts.push(`Regla${c.periodStart ? " [I]" : ""}${c.periodEnd ? " [F]" : ""}`);
        if (c.illness || c.illnessN) parts.push(`Enfermedad${c.illnessStart ? " [I]" : ""}${c.illnessEnd ? " [F]" : ""}`);
        return parts.join("\n");
      }));
    }
    cal.push([]);
  }
  const ws2 = XLSX.utils.aoa_to_sheet(cal);
  ws2["!cols"] = WEEK.map(() => ({ wch: 24 }));
  XLSX.utils.book_append_sheet(book, ws2, "Calendario");

  // 3. Gráfica: datos diarios con barras de texto calculadas en Excel
  const daily = combinedDailyRows(entries);
  const gHead = ["Fecha", "Suma de niveles", "Nº conductas", "Barra conducta", "Pis sin escape", "Pis con escape", "Caca sin escape", "Caca con escape", "Sangrado (1-3)", "Fiebre (ºC)", "Día de regla", "Enfermedad"];
  const g: (string | number | null)[][] = [...head("Datos de la gráfica conjunta"), gHead];
  daily.forEach((r) => g.push([es(r.day), r.level, r.count, null, r.urineNormal, r.urineEscape, r.fecesNormal, r.fecesEscape, r.flow, r.fever, r.period ? "Sí" : "No", r.illness]));
  const ws3 = XLSX.utils.aoa_to_sheet(g);
  daily.forEach((_, i) => { ws3[`D${i + 5}`] = { t: "s", f: `REPT("█",B${i + 5})` }; });
  ws3["!cols"] = gHead.map((h) => ({ wch: h === "Barra conducta" ? 30 : 14 }));
  XLSX.utils.book_append_sheet(book, ws3, "Gráfica");

  // 4. Patrones: generales y menstruación frente a conducta (fórmulas sobre la hoja Gráfica)
  const last = daily.length + 4;
  const rng = (c: string) => `'Gráfica'!${c}5:${c}${last}`;
  const p: (string | number | null)[][] = [...head("Patrones"), ["Patrones generales"], ...findPatterns(entries).map((l) => [l]), [], ["Menstruación y conducta"], ["", "Días con regla", "Días sin regla", "Diferencia"]];
  const base = p.length + 1;
  p.push(["Días", null, null, null], ["Media diaria de suma de niveles", null, null, null], ["Media diaria de nº de conductas", null, null, null], ["Total de conductas", null, null, null]);
  const ws4 = XLSX.utils.aoa_to_sheet(p);
  const set = (cell: string, f: string, z?: string) => { ws4[cell] = { t: "n", f, ...(z ? { z } : {}) }; };
  set(`B${base}`, `COUNTIF(${rng("K")},"Sí")`); set(`C${base}`, `COUNTIF(${rng("K")},"No")`);
  for (const [row, col] of [[base + 1, "B"], [base + 2, "C"]] as const) {
    set(`B${row}`, `IFERROR(AVERAGEIF(${rng("K")},"Sí",${rng(col)}),0)`, "0.0");
    set(`C${row}`, `IFERROR(AVERAGEIF(${rng("K")},"No",${rng(col)}),0)`, "0.0");
    set(`D${row}`, `B${row}-C${row}`, "0.0");
  }
  set(`B${base + 3}`, `SUMIF(${rng("K")},"Sí",${rng("C")})`); set(`C${base + 3}`, `SUMIF(${rng("K")},"No",${rng("C")})`);
  ws4["!ref"] = `A1:D${base + 4}`;
  XLSX.utils.sheet_add_aoa(ws4, [["Nota: los días con regla van del inicio al fin de cada episodio registrado."]], { origin: `A${base + 5}` });
  ws4["!cols"] = [{ wch: 70 }, { wch: 16 }, { wch: 16 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(book, ws4, "Patrones");

  const data = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const blob = new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const name = `${fileBase(patientName)}-historial-conjunto.xlsx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { blob, name };
}
