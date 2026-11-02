import type { TimelineEntry } from "./logs";

export function behaviorChartSeries(entries: TimelineEntry[]) {
  const byDay = new Map<string, { day: string; label: string; total: number; count: number }>();
  for (const entry of entries) {
    if (entry.kind !== "ABC") continue;
    const day = entry.at.slice(0, 10);
    const point = byDay.get(day) ?? {
      day,
      label: new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" }),
      total: 0,
      count: 0,
    };
    const level = entry.row["intensity"];
    point.total += typeof level === "number" && Number.isFinite(level) ? level : 0;
    point.count += 1;
    byDay.set(day, point);
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}