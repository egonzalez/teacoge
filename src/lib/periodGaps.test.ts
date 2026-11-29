import { describe, expect, it } from "vitest";
import { periodEpisodeGaps } from "./clinicalCharts";

describe("periodEpisodeGaps", () => {
  it("cuenta el ciclo de inicio a inicio y los días sin regla entre fin e inicio", () => {
    const r = periodEpisodeGaps([
      { start: "2026-10-01T08:00", end: "2026-10-05T08:00", last: "2026-10-05T08:00" },
      { start: "2026-10-29T08:00", end: "2026-11-02T08:00", last: "2026-11-02T08:00" },
    ]);
    expect(r.rows[0]).toEqual({ start: "2026-10-01T08:00", cycleDays: null, gapDays: null });
    expect(r.rows[1]?.cycleDays).toBe(28);
    expect(r.rows[1]?.gapDays).toBe(23);
    expect(r.averageCycle).toBe(28);
  });
});
