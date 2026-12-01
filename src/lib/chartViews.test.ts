import { describe, expect, it } from "vitest";
import { behaviorCalendar, calendarRecordCounts, episodeMark, heatLevel, illnessLevel, panelSeries } from "./chartViews";
import type { TimelineEntry } from "./logs";

const e = (kind: string, at: string, row: Record<string, unknown>) => ({ kind, at, row }) as unknown as TimelineEntry;

describe("chartViews", () => {
  it("cuenta registros diarios de cada ficha sin confundir cantidad con horas o porcentaje", () => {
    const rows = [
      e("SLEEP", "2026-11-04T10:00:00Z", { sleep_start: "2026-11-03T22:00:00Z", sleep_end: "2026-11-04T06:30:00Z" }),
      e("MEAL", "2026-11-04T12:00:00Z", { amount_eaten_percentage: 75 }),
      e("MEAL", "2026-11-04T18:00:00Z", { amount_eaten_percentage: 100 }),
      e("MEDICATION", "2026-11-04T09:00:00Z", {}),
      e("ABC", "2026-11-04T09:00:00Z", { intensity: 4 }),
      e("SPHINCTER", "2026-11-04T09:00:00Z", {}),
      e("PERIOD", "2026-11-04T09:00:00Z", { phase: "START" }),
      e("ILLNESS", "2026-11-04T09:00:00Z", { phase: "START" }),
    ];
    const cell = behaviorCalendar(rows).flatMap((month) => month.weeks.flat()).find((c) => c?.day === "2026-11-04");
    expect(cell?.records).toEqual({ SLEEP: 1, MEAL: 2, MEDICATION: 1, ABC: 1, SPHINCTER: 1, PERIOD: 1, ILLNESS: 1 });
    if (!cell) throw new Error("Falta el día registrado");
    expect(calendarRecordCounts(cell).map((record) => [record.kind, record.count])).toEqual([["ABC", 1], ["SLEEP", 1], ["MEAL", 2], ["SPHINCTER", 1], ["MEDICATION", 1]]);
    const values = Object.fromEntries(calendarRecordCounts(cell).map((r) => [r.kind, r.value]));
    expect(values["SLEEP"]).toBe("8.5h");
    expect(values["MEAL"]).toBe("87.5%");
  });
  it("marca inicio con I, días intermedios con M y final con F", () => {
    expect(episodeMark(true, false)).toBe("I");
    expect(episodeMark(false, false)).toBe("M");
    expect(episodeMark(false, true)).toBe("F");
  });
  it("crea calendario aunque solo haya comida o descanso y respeta las fichas recibidas", () => {
    const months = behaviorCalendar([e("SLEEP", "2026-10-04T10:00:00Z", {}), e("MEAL", "2026-11-05T10:00:00Z", {})]);
    expect(months.map((month) => month.key)).toEqual(["2026-10", "2026-11"]);
    const cell = months.flatMap((month) => month.weeks.flat()).find((c) => c?.day === "2026-11-05");
    expect(cell?.records).toEqual({ MEAL: 1 });
  });
  it("no cuenta días sin registro como nuevos registros durante una enfermedad", () => {
    const cells = behaviorCalendar([e("ILLNESS", "2026-11-03T10:00:00Z", { illness_end: "2026-11-07" })]).flatMap((month) => month.weeks.flat());
    expect(cells.find((c) => c?.day === "2026-11-04")?.records).toEqual({});
    expect(cells.find((c) => c?.day === "2026-11-07")).toMatchObject({ records: {}, illnessEnd: true });
  });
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
