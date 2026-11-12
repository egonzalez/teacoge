import { describe, expect, it } from "vitest";
import { behaviorCalendar, heatLevel, illnessLevel, panelSeries } from "./chartViews";
import type { TimelineEntry } from "./logs";

const e = (kind: string, at: string, row: Record<string, unknown>) => ({ kind, at, row }) as unknown as TimelineEntry;

describe("chartViews", () => {
  it("marca solo inicio y final en enfermedad y cuenta cada día registrado", () => {
    const calendar = behaviorCalendar([
      e("ILLNESS", "2026-11-03T10:00:00Z", { illness: "Resfriado", phase: "START" }),
      e("ILLNESS", "2026-11-04T10:00:00Z", { illness: "Resfriado", phase: "MIDDLE" }),
      e("ILLNESS", "2026-11-07T10:00:00Z", { illness: "Resfriado", phase: "END" }),
    ]);
    const cells = calendar.flatMap((m) => m.weeks.flat());
    expect(cells.find((c) => c?.day === "2026-11-03")).toMatchObject({ illnessStart: true, illnessEnd: false, illnessN: 1 });
    expect(cells.find((c) => c?.day === "2026-11-04")).toMatchObject({ illnessStart: false, illnessEnd: false, illnessN: 1 });
    expect(cells.find((c) => c?.day === "2026-11-07")).toMatchObject({ illnessStart: false, illnessEnd: true, illnessN: 1 });
  });
  it("clasifica la enfermedad por fiebre", () => {
    expect(illnessLevel(null)).toBe(1);
    expect(illnessLevel(37.8)).toBe(2);
    expect(illnessLevel(39)).toBe(3);
  });

  it("alinea los paneles por día y extiende la enfermedad hasta su fin", () => {
    const s = panelSeries([
      e("ABC", "2026-11-01T10:00:00Z", { intensity: 3 }),
      e("ABC", "2026-11-01T12:00:00Z", { intensity: 2 }),
      e("ILLNESS", "2026-11-02T08:00:00Z", { fever: 38, illness_end: "2026-11-04" }),
    ]);
    expect(s.map((p) => p.day)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"]);
    expect(s[0]).toMatchObject({ abcLevel: 5, abcCount: 2, illness: null });
    expect(s[3]?.illness).toBe(2);
  });

  it("calendario empieza en lunes y colorea según la suma", () => {
    const [m] = behaviorCalendar([e("ABC", "2026-11-04T10:00:00Z", { intensity: 4 })]);
    expect(m?.weeks[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    const cell = m?.weeks.flat().find((c) => c?.day === "2026-11-04");
    expect(cell).toMatchObject({ total: 4, count: 1, level: 5 });
    expect(heatLevel(0, 10)).toBe(0);
    expect(heatLevel(3, 10)).toBe(2);
  });
});
