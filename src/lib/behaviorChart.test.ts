import { expect, it } from "vitest";
import { buildTimeline } from "./logs";
import { behaviorChartSeries } from "./behaviorChart";

it("sums each behavior level and independently counts the daily total", () => {
  const entries = buildTimeline({ sphincter: [], meals: [], sleep: [], medication: [], abc: [
    { id: "1", timestamp: "2026-11-02T10:00:00", intensity: 2 },
    { id: "2", timestamp: "2026-11-02T11:00:00", intensity: 5 },
    { id: "3", timestamp: "2026-11-03T10:00:00", intensity: 3 },
  ] });
  expect(behaviorChartSeries(entries).map(({ day, total, count }) => ({ day, total, count }))).toEqual([
    { day: "2026-11-02", total: 7, count: 2 },
    { day: "2026-11-03", total: 3, count: 1 },
  ]);
});