import type { TimelineEntry } from "./logs";

const FLOW: Record<string, number> = { LIGHT: 1, MEDIUM: 2, HEAVY: 3 };
export type ClinicalPoint = { day: string; level: number; start: boolean; end: boolean };
/** Episode dates are independent of temperature measurements. Never extend a fever to the end date. */
export function illnessChartEpisodes(entries: TimelineEntry[]) {
  return entries.filter((e) => e.kind === "ILLNESS" && e.at).map((e, index) => {
    const start = e.at.slice(0, 10);
    const rawEnd = String(e.row["illness_end"] ?? "").slice(0, 10);
    const end = rawEnd && rawEnd >= start ? rawEnd : null;
    const level = recordedFever(e.row["fever"]);
    return { key: `illness${index}`, start, end, name: String(e.row["illness"] ?? "") || "Enfermedad", points: level == null ? [] : [{ day: start, level, start: false, end: false }] };
  }).sort((a, b) => a.start.localeCompare(b.start));
}
export function recordedFever(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
/** Daily maxima from recorded measurements only; no inferred temperature. */
export function clinicalSeries(entries: TimelineEntry[], kind: "PERIOD" | "ILLNESS"): ClinicalPoint[] {
  const map = new Map<string, ClinicalPoint>();
  for (const e of entries) {
    if (e.kind !== kind || !e.at) continue;
    const level = kind === "PERIOD" ? FLOW[String(e.row["flow"] ?? "")] ?? 0 : recordedFever(e.row["fever"]);
    if (level == null) continue;
    const day = e.at.slice(0, 10);
    const p = map.get(day) ?? { day, level, start: false, end: false };
    p.level = Math.max(p.level, level);
    p.start ||= kind === "PERIOD" ? e.row["phase"] === "START" : true;
    p.end ||= kind === "PERIOD" ? e.row["phase"] === "END" : String(e.row["illness_end"] ?? "").slice(0, 10) === day;
    map.set(day, p);
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
}
export function periodEpisodes(entries: TimelineEntry[]) {
  const rows = entries.filter((e) => e.kind === "PERIOD" && e.at).sort((a, b) => a.at.localeCompare(b.at));
  const out: { start: string; end: string | null; records: number; last: string }[] = [];
  let current: (typeof out)[number] | null = null;
  for (const e of rows) {
    if (e.row["phase"] === "START" || !current) {
      current = { start: e.at, end: null, records: 0, last: e.at };
      out.push(current);
    }
    current.records++;
    current.last = e.at;
    if (e.row["phase"] === "END") { current.end = e.at; current = null; }
  }
  return out;
}
export function episodeFever(entries: TimelineEntry[], start: string, end: string | null): number | null {
  const values = entries.filter((e) => ["ILLNESS", "HEALTH"].includes(e.kind) && e.at.slice(0, 10) >= start.slice(0, 10) && (!end || e.at.slice(0, 10) <= end.slice(0, 10)))
    .map((e) => recordedFever(e.row["fever"])).filter((v): v is number => v != null);
  return values.length ? Math.max(...values) : null;
}