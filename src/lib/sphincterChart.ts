import type { TimelineEntry } from "./logs";

export const SPHINCTER_CHART_SERIES = [
  { key: "urineEscape", name: "Pis: escape", color: "var(--color-sph-urine-escape)", opacity: 1 },
  { key: "urineNormal", name: "Pis: sin escape", color: "var(--color-sph-urine-normal)", opacity: 1 },
  { key: "fecesEscape", name: "Caca: escape", color: "var(--color-sph-feces-escape)", opacity: 1 },
  { key: "fecesNormal", name: "Caca: sin escape", color: "var(--color-sph-feces-normal)", opacity: 1 },
] as const;

export const SPHINCTER_RECORD_TILE = {
  urineEscape: "bg-sph-urine-escape text-ink",
  urineNormal: "bg-sph-urine-normal text-ink",
  fecesEscape: "bg-sph-feces-escape text-ink",
  fecesNormal: "bg-sph-feces-normal text-ink",
} as const;

export type SphincterChartKey = typeof SPHINCTER_CHART_SERIES[number]["key"];
export type SphincterChartPoint = { day: string; label: string } & Record<SphincterChartKey, number>;

/** Classify accidents independently of urine/feces for both charts. */
export function sphincterChartBucket(row: Record<string, unknown>): "escape" | "normal" {
  return row["location"] === "ACCIDENT" || row["initiative"] === "ACCIDENT" ? "escape" : "normal";
}

export function sphincterChartKey(row: Record<string, unknown>): SphincterChartKey {
  const escape = sphincterChartBucket(row) === "escape";
  return row["type"] === "FECES" ? (escape ? "fecesEscape" : "fecesNormal") : (escape ? "urineEscape" : "urineNormal");
}

export function sphincterChartSeries(entries: TimelineEntry[]): SphincterChartPoint[] {
  const byDay = new Map<string, SphincterChartPoint>();
  for (const entry of entries) {
    if (entry.kind !== "SPHINCTER") continue;
    const day = entry.at.slice(0, 10);
    const point = byDay.get(day) ?? {
      day,
      label: new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" }),
      urineNormal: 0,
      urineEscape: 0,
      fecesNormal: 0,
      fecesEscape: 0,
    };
    point[sphincterChartKey(entry.row)] += 1;
    byDay.set(day, point);
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}