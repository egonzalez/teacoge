import type { TimelineEntry } from "./logs";

export type SphincterChartPoint = { day: string; label: string; normal: number; escape: number };

/** Classify accidents independently of urine/feces for both charts. */
export function sphincterChartBucket(row: Record<string, unknown>): "escape" | "normal" {
  return row["location"] === "ACCIDENT" || row["initiative"] === "ACCIDENT" ? "escape" : "normal";
}

export function sphincterChartSeries(entries: TimelineEntry[]): SphincterChartPoint[] {
  const byDay = new Map<string, SphincterChartPoint>();
  for (const entry of entries) {
    if (entry.kind !== "SPHINCTER") continue;
    const day = entry.at.slice(0, 10);
    const point = byDay.get(day) ?? {
      day,
      label: new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" }),
      normal: 0,
      escape: 0,
    };
    point[sphincterChartBucket(entry.row)] += 1;
    byDay.set(day, point);
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}