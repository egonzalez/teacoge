import { describe, expect, it } from "vitest";
import { clinicalSeries, periodEpisodes, episodeFever, illnessChartEpisodes, periodChartEpisodes } from "./clinicalCharts";
import type { TimelineEntry } from "./logs";
const entry = (kind: TimelineEntry["kind"], day: string, row: Record<string, unknown>) => ({ kind, at: `${day}T12:00:00Z`, row }) as TimelineEntry;
describe("clinical chart measurements", () => {
  it("separates menstrual END from the next START, including consecutive days", () => {
    const episodes = periodChartEpisodes([
      entry("PERIOD", "2026-11-01", { phase: "START", flow: "HEAVY" }),
      entry("PERIOD", "2026-11-03", { phase: "END", flow: "LIGHT" }),
      entry("PERIOD", "2026-11-04", { phase: "START", flow: "MEDIUM" }),
      entry("PERIOD", "2026-11-06", { phase: "END", flow: "LIGHT" }),
    ]);
    expect(episodes.map((e) => e.points.map((p) => p.day))).toEqual([["2026-11-01", "2026-11-03"], ["2026-11-04", "2026-11-06"]]);
    expect(episodes.map((e) => e.points.map((p) => p.level))).toEqual([[3, 1], [2, 1]]);
    expect(new Set(episodes.map((e) => e.key)).size).toBe(2);
  });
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
describe("illness dates independent of fever", () => {
  it("never joins the final fever of an illness to a new illness with the same name", () => {
    const episodes = illnessChartEpisodes([
      entry("ILLNESS", "2026-11-01", { illness: "Catarro", phase: "START", fever: 39 }),
      entry("ILLNESS", "2026-11-03", { illness: "Catarro", phase: "END", fever: 37 }),
      entry("ILLNESS", "2026-11-04", { illness: "Catarro", phase: "START", fever: 38.5 }),
      entry("ILLNESS", "2026-11-06", { illness: "Catarro", phase: "END", fever: 37.5 }),
    ]);
    expect(episodes.map((e) => e.points.map((p) => p.day))).toEqual([["2026-11-01", "2026-11-03"], ["2026-11-04", "2026-11-06"]]);
    expect(episodes.map((e) => e.end)).toEqual(["2026-11-03", "2026-11-06"]);
    expect(new Set(episodes.map((e) => e.key)).size).toBe(2);
  });
  it("groups initial, middle and final illness days with their actual fever readings", () => {
    const episodes = illnessChartEpisodes([
      entry("ILLNESS", "2026-11-05", { illness: "Resfriado", phase: "END", fever: 37 }),
      entry("ILLNESS", "2026-11-03", { illness: "Resfriado", phase: "START", fever: 38.5 }),
      entry("ILLNESS", "2026-11-04", { illness: "resfriado", phase: "MIDDLE", fever: 38 }),
      entry("ILLNESS", "2026-11-10", { illness: "Resfriado", phase: "START", fever: null }),
    ]);
    expect(episodes).toHaveLength(2);
    expect(episodes[0]).toMatchObject({ start: "2026-11-03", end: "2026-11-05" });
    expect(episodes[0]?.points.map((p) => [p.day, p.level])).toEqual([["2026-11-03", 38.5], ["2026-11-04", 38], ["2026-11-05", 37]]);
    expect(episodes[1]?.points).toEqual([]);
  });
  it("retains initial and final illness days without fever", () => {
    expect(illnessChartEpisodes([
      entry("ILLNESS", "2026-11-03", { illness: "Resfriado", phase: "START" }),
      entry("ILLNESS", "2026-11-04", { illness: "Resfriado", phase: "MIDDLE" }),
      entry("ILLNESS", "2026-11-07", { illness: "Resfriado", phase: "END" }),
    ])[0]).toMatchObject({ start: "2026-11-03", end: "2026-11-07", points: [] });
  });
  it("keeps a cold from 3–7 November without inventing temperatures", () => {
    const [episode] = illnessChartEpisodes([entry("ILLNESS", "2026-11-03", { illness: "Resfriado", illness_end: "2026-11-07T12:00:00Z", fever: null })]);
    expect(episode).toMatchObject({ start: "2026-11-03", end: "2026-11-07", points: [] });
  });
  it("retains the end date without copying the start temperature", () => {
    const [episode] = illnessChartEpisodes([entry("ILLNESS", "2026-11-03", { illness_end: "2026-11-07T12:00:00Z", fever: 38.5 })]);
    expect(episode?.end).toBe("2026-11-07");
    expect(episode?.points).toEqual([{ day: "2026-11-03", level: 38.5, start: false, end: false }]);
  });
  it("does not join distinct illnesses into one fever curve", () => {
    const episodes = illnessChartEpisodes([entry("ILLNESS", "2026-11-03", { fever: 38 }), entry("ILLNESS", "2026-11-10", { fever: 39 })]);
    expect(episodes.map((e) => e.points.map((p) => p.level))).toEqual([[38], [39]]);
    expect(new Set(episodes.map((e) => e.key)).size).toBe(2);
    expect(episodes.every((e) => e.end === null)).toBe(true);
  });
});
