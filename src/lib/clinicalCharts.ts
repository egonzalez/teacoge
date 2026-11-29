import type { TimelineEntry } from "./logs";

const FLOW: Record<string, number> = { LIGHT: 1, MEDIUM: 2, HEAVY: 3 };
export type ClinicalPoint = { day: string; level: number; start: boolean; end: boolean };
/** Independent menstrual paths; END closes a path and START always opens a new one. */
export function periodChartEpisodes(entries: TimelineEntry[]) {
  type Episode = { key: string; start: string; end: string | null; name: string; points: ClinicalPoint[] };
  const episodes: Episode[] = [];
  let current: Episode | null = null;
  for (const entry of entries.filter((e) => e.kind === "PERIOD" && e.at).sort((a, b) => a.at.localeCompare(b.at))) {
    const day = entry.at.slice(0, 10);
    if (!current || entry.row["phase"] === "START") {
      current = { key: `period${episodes.length}`, start: day, end: null, name: "Menstruación", points: [] };
      episodes.push(current);
    }
    const point = clinicalSeries([entry], "PERIOD")[0];
    if (point) {
      const previous = current.points.find((p) => p.day === day);
      if (previous) {
        previous.level = Math.max(previous.level, point.level);
        previous.start ||= point.start;
        previous.end ||= point.end;
      } else current.points.push(point);
    }
    if (entry.row["phase"] === "END") {
      current.end = day;
      current = null;
    }
  }
  return episodes;
}
/** Episode dates are independent of temperature measurements. Never extend a fever to the end date. */
export function illnessChartEpisodes(entries: TimelineEntry[]) {
  type Episode = { key: string; start: string; end: string | null; name: string; points: ClinicalPoint[] };
  const episodes: Episode[] = [];
  const active = new Map<string, Episode>();
  const rows = entries.filter((e) => e.kind === "ILLNESS" && e.at).sort((a, b) => a.at.localeCompare(b.at));
  for (const e of rows) {
    const day = e.at.slice(0, 10);
    const name = String(e.row["illness"] ?? "") || "Enfermedad";
    const nameKey = name.trim().toLocaleLowerCase("es");
    const phase = e.row["phase"];
    let episode = phase && phase !== "START" ? active.get(nameKey) : undefined;
    if (!episode) {
      episode = { key: `illness${episodes.length}`, start: day, end: null, name, points: [] };
      episodes.push(episode);
    }
    const level = recordedFever(e.row["fever"]);
    if (level != null) {
      const previous = episode.points.find((point) => point.day === day);
      if (previous) previous.level = Math.max(previous.level, level);
      else episode.points.push({ day, level, start: false, end: false });
    }
    const rawEnd = String(e.row["illness_end"] ?? "").slice(0, 10);
    if (phase === "END") episode.end = day;
    else if (rawEnd && rawEnd >= day) episode.end = rawEnd;
    if (episode.end) active.delete(nameKey);
    else active.set(nameKey, episode);
  }
  return episodes;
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
/** Días entre menstruaciones: ciclo (inicio a inicio) y días sin regla (fin a siguiente inicio). */
export function periodEpisodeGaps(episodes: { start: string; end: string | null; last: string }[]) {
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000;
  const rows = episodes.map((e, i) => {
    const prev = episodes[i - 1];
    if (!prev) return { start: e.start, cycleDays: null as number | null, gapDays: null as number | null };
    return { start: e.start, cycleDays: day(e.start) - day(prev.start), gapDays: Math.max(0, day(e.start) - day(prev.end ?? prev.last) - 1) };
  });
  const cycles = rows.map((r) => r.cycleDays).filter((v): v is number => v != null);
  return { rows, averageCycle: cycles.length ? Math.round(cycles.reduce((a, b) => a + b, 0) / cycles.length) : null };
}
