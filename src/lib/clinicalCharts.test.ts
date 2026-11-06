import { describe, expect, it } from "vitest";
import { clinicalSeries, periodEpisodes, episodeFever } from "./clinicalCharts";
import type { TimelineEntry } from "./logs";
const entry = (kind: TimelineEntry["kind"], day: string, row: Record<string, unknown>) => ({ kind, at: `${day}T12:00:00Z`, row }) as TimelineEntry;
describe("clinical chart measurements", () => {
  it("uses actual daily fever maxima and omits missing measurements", () => {
    expect(clinicalSeries([entry("ILLNESS", "2026-11-01", { fever: 38.5 }), entry("ILLNESS", "2026-11-01", { fever: 39 }), entry("ILLNESS", "2026-11-02", { fever: null })], "ILLNESS")).toEqual([{ day: "2026-11-01", level: 39, start: true, end: false }]);
  });
  it("orders bleeding and retains start and final markers", () => {
    expect(clinicalSeries([entry("PERIOD", "2026-11-02", { flow: "LIGHT", phase: "END" }), entry("PERIOD", "2026-11-01", { flow: "HEAVY", phase: "START" })], "PERIOD")).toEqual([{ day: "2026-11-01", level: 3, start: true, end: false }, { day: "2026-11-02", level: 1, start: false, end: true }]);
  });
  it("lists all episodes chronologically and only fever recorded within the episode", () => {
    const rows = [entry("PERIOD", "2026-11-02", { phase: "END" }), entry("PERIOD", "2026-11-01", { phase: "START" }), entry("ILLNESS", "2026-11-01", { fever: 38.5 }), entry("HEALTH", "2026-11-03", { fever: 40 })];
    const episodes = periodEpisodes(rows);
    expect(episodes[0]).toMatchObject({ start: "2026-11-01T12:00:00Z", end: "2026-11-02T12:00:00Z", records: 2 });
    expect(episodeFever(rows, episodes[0]?.start ?? "", episodes[0]?.end ?? null)).toBe(38.5);
  });
});