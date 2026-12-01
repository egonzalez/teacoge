import type { TimelineEntry } from "./logs";

export function sleepSeries(entries: TimelineEntry[]) {
  const byDay = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind !== "SLEEP") continue;
    const start = entry.row["sleep_start"], end = entry.row["sleep_end"];
    if (typeof start !== "string" || typeof end !== "string") continue;
    const hours = (Date.parse(end) - Date.parse(start)) / 3600000;
    if (!Number.isFinite(hours) || hours < 0 || hours > 24) continue;
    const day = end.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + hours);
  }
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, total]) => ({ day, total: Number(total.toFixed(1)) }));
}

export function mealSeries(entries: TimelineEntry[]) {
  const byDay = new Map<string, { sum: number; count: number }>();
  for (const entry of entries) {
    if (entry.kind !== "MEAL") continue;
    const value = entry.row["amount_eaten_percentage"];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const day = entry.at.slice(0, 10), previous = byDay.get(day) ?? { sum: 0, count: 0 };
    byDay.set(day, { sum: previous.sum + value, count: previous.count + 1 });
  }
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => ({ day, total: Math.round(value.sum / value.count * 10) / 10 }));
}