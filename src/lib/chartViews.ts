import { KIND_LABEL, type LogKind, type TimelineEntry } from "./logs";
import { illnessChartEpisodes } from "./clinicalCharts";
import { behaviorChartSeries } from "./behaviorChart";
import { mealSeries, sleepSeries } from "./extraChartSeries";

const DAY_MS = 86400000;
export const addDay = (day: string, n = 1) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
export const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

const FLOW: Record<string, number> = { LIGHT: 1, MEDIUM: 2, HEAVY: 3 };
export const ILLNESS_LEVELS = ["Sin síntomas", "Leve", "Moderada", "Grave"] as const;

/** Nivel de enfermedad según la fiebre: sin fiebre leve, desde 37,5 moderada, desde 38,5 grave. */
export function illnessLevel(fever: unknown): 1 | 2 | 3 {
  const f = typeof fever === "number" ? fever : Number(fever);
  if (!Number.isFinite(f) || f <= 0) return 1;
  return f >= 38.5 ? 3 : f >= 37.5 ? 2 : 1;
}

export type PanelPoint = { day: string; label: string; abcLevel: number | null; abcCount: number | null; period: number | null; illness: number | null };

/** Serie diaria continua (sin huecos) compartida por los tres paneles alineados. */
export function panelSeries(entries: TimelineEntry[]): PanelPoint[] {
  const dated = entries.filter((e) => e.at && ["ABC", "PERIOD", "ILLNESS"].includes(e.kind));
  if (!dated.length) return [];
  const days = dated.map((e) => e.at.slice(0, 10)).sort();
  const first = days[0]!;
  let last = days[days.length - 1]!;
  for (const e of dated) {
    if (e.kind !== "ILLNESS") continue;
    const end = String(e.row["illness_end"] ?? "").slice(0, 10);
    if (end && end > last) last = end;
  }
  const map = new Map<string, PanelPoint>();
  for (let d = first; d <= last && map.size < 400; d = addDay(d)) {
    map.set(d, { day: d, label: shortDay(d), abcLevel: null, abcCount: null, period: null, illness: null });
  }
  for (const b of behaviorChartSeries(entries)) {
    const p = map.get(b.day);
    if (p) { p.abcLevel = b.total; p.abcCount = b.count; }
  }
  for (const e of dated) {
    const d = e.at.slice(0, 10);
    if (e.kind === "PERIOD") {
      const p = map.get(d);
      if (p) p.period = Math.max(p.period ?? 0, FLOW[String(e.row["flow"] ?? "")] ?? 0);
    }
    if (e.kind === "ILLNESS") {
      const endRaw = String(e.row["illness_end"] ?? "").slice(0, 10);
      const end = endRaw || last;
      const level = illnessLevel(e.row["fever"]);
      for (let x = d; x <= end; x = addDay(x)) {
        const p = map.get(x);
        if (p) p.illness = Math.max(p.illness ?? 0, level);
      }
    }
  }
  return [...map.values()];
}

export const CALENDAR_RECORD_SERIES: { kind: LogKind; short: string; color: string }[] = [
  { kind: "ABC", short: "Cond.", color: "var(--color-behavior-count)" },
  { kind: "SLEEP", short: "Desc.", color: "var(--color-chart-sleep)" },
  { kind: "MEAL", short: "Com.", color: "var(--color-chart-meal)" },
  { kind: "SPHINCTER", short: "Esf.", color: "var(--color-sph-urine-normal)" },
  { kind: "PERIOD", short: "Mens.", color: "var(--color-period-flow)" },
  { kind: "ILLNESS", short: "Enf.", color: "var(--color-sky)" },
  { kind: "MEDICATION", short: "Med.", color: "var(--color-chart-medication)" },
  { kind: "HEALTH", short: "Salud", color: "var(--color-coral)" },
  { kind: "PICTOGRAM", short: "Comun.", color: "var(--color-mint)" },
];
/** Menstruación y Enfermedad se marcan con I/M/F; el resto con su cantidad, horas dormidas o % medio comido. */
export function calendarRecordCounts(cell: NonNullable<CalendarCell>) {
  return CALENDAR_RECORD_SERIES.flatMap((series) => {
    if (series.kind === "PERIOD" || series.kind === "ILLNESS") return [];
    const count = cell.records[series.kind] ?? 0;
    if (!count) return [];
    const value = series.kind === "SLEEP" && cell.sleepHours != null ? `${cell.sleepHours}h`
      : series.kind === "MEAL" && cell.mealPct != null ? `${cell.mealPct}%` : String(count);
    const detail = series.kind === "SLEEP" && cell.sleepHours != null ? `${cell.sleepHours} horas dormidas`
      : series.kind === "MEAL" && cell.mealPct != null ? `${cell.mealPct}% comido de media` : `${count} registros`;
    return [{ ...series, label: KIND_LABEL[series.kind], count, value, detail }];
  });
}
/** Letra del cuadrado de un episodio: I inicio, F final, M días intermedios. */
export const episodeMark = (start: boolean, end: boolean) => (start ? "I" : end ? "F" : "M");
export type CalendarExtras = { records: Partial<Record<LogKind, number>>; period: number; illness: number; urine: number; feces: number; escapes: number; periodN: number; illnessN: number; periodStart: boolean; periodEnd: boolean; illnessStart: boolean; illnessEnd: boolean; sleepHours: number | null; mealPct: number | null };
const emptyExtras = (): CalendarExtras => ({ records: {}, period: 0, illness: 0, urine: 0, feces: 0, escapes: 0, periodN: 0, illnessN: 0, periodStart: false, periodEnd: false, illnessStart: false, illnessEnd: false, sleepHours: null, mealPct: null });
export type CalendarCell = ({ day: string; total: number; count: number; level: number } & CalendarExtras) | null;
export type CalendarMonth = { key: string; title: string; weeks: CalendarCell[][] };

/** Nivel de color 0-5 del calendario según la suma de niveles respecto al máximo. */
export function heatLevel(total: number, max: number) {
  if (total <= 0 || max <= 0) return 0;
  return Math.min(5, Math.max(1, Math.ceil((total / max) * 5)));
}

/** Calendario mensual (semanas de lunes a domingo) con la suma de niveles y el total de conductas. */
export function behaviorCalendar(entries: TimelineEntry[]): CalendarMonth[] {
  const series = behaviorChartSeries(entries);
  const max = Math.max(0, ...series.map((s) => s.total));
  const byDay = new Map(series.map((s) => [s.day, s]));
  const extras = new Map<string, CalendarExtras>();
  const ex = (d: string) => { const v = extras.get(d) ?? emptyExtras(); extras.set(d, v); return v; };
  for (const e of entries) {
    if (!e.at) continue;
    const d = e.at.slice(0, 10);
    const recordCounts = ex(d).records;
    recordCounts[e.kind] = (recordCounts[e.kind] ?? 0) + 1;
    if (e.kind === "PERIOD") {
      const v = ex(d);
      v.period = Math.max(v.period, FLOW[String(e.row["flow"] ?? "")] ?? 1);
      v.periodN += 1;
      if (e.row["phase"] === "START") v.periodStart = true;
      if (e.row["phase"] === "END") v.periodEnd = true;
    }
    if (e.kind === "SPHINCTER") {
      const v = ex(d);
      if (e.row["type"] === "FECES") v.feces += 1; else v.urine += 1;
      if (e.row["location"] === "ACCIDENT" || e.row["initiative"] === "ACCIDENT") v.escapes += 1;
    }
    if (e.kind === "ILLNESS") {
      const end = String(e.row["illness_end"] ?? "").slice(0, 10) || d;
      const lvl = illnessLevel(e.row["fever"]);
      ex(d).illnessN += 1;
      if (!e.row["phase"] || e.row["phase"] === "START") ex(d).illnessStart = true;
      if (e.row["phase"] === "END") ex(d).illnessEnd = true;
      else if (e.row["illness_end"]) ex(end).illnessEnd = true;
      for (let x = d; x <= end; x = addDay(x)) ex(x).illness = Math.max(ex(x).illness, lvl);
    }
  }
  for (const p of sleepSeries(entries)) ex(p.day).sleepHours = p.total;
  for (const p of mealSeries(entries)) ex(p.day).mealPct = p.total;
  for (const episode of illnessChartEpisodes(entries)) {
    ex(episode.start).illnessStart = true;
    if (episode.end) ex(episode.end).illnessEnd = true;
    for (let d = episode.start; d <= (episode.end ?? episode.points.at(-1)?.day ?? episode.start); d = addDay(d)) {
      ex(d).illness = Math.max(ex(d).illness, 1);
    }
  }
  const months = [...new Set([...series.map((s) => s.day), ...extras.keys()].map((d) => d.slice(0, 7)))].sort();
  if (!months.length) return [];
  return months.map((key) => {
    const [y, m] = key.split("-").map(Number) as [number, number];
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const cells: CalendarCell[] = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= daysIn; d++) {
      const day = `${key}-${String(d).padStart(2, "0")}`;
      const s = byDay.get(day);
      cells.push({ day, total: s?.total ?? 0, count: s?.count ?? 0, level: heatLevel(s?.total ?? 0, max), ...(extras.get(day) ?? emptyExtras()) });
    }
    while (cells.length % 7) cells.push(null);
    const weeks: CalendarCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    const title = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
    return { key, title: title.charAt(0).toUpperCase() + title.slice(1), weeks };
  });
}
