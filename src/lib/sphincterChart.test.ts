import { describe, expect, it } from "vitest";
import { buildTimeline } from "./logs";
import { sphincterChartBucket, sphincterChartSeries } from "./sphincterChart";

describe("sphincter chart groups", () => {
  it("counts urine and fecal escapes together, including either accident marker", () => {
    expect(sphincterChartBucket({ type: "URINE", location: "ACCIDENT" })).toBe("escape");
    expect(sphincterChartBucket({ type: "FECES", location: "ACCIDENT" })).toBe("escape");
    expect(sphincterChartBucket({ type: "FECES", location: "TOILET", initiative: "ACCIDENT" })).toBe("escape");
  });

  it("counts all non-escape records in the separate normal group", () => {
    expect(sphincterChartBucket({ type: "URINE", location: "TOILET" })).toBe("normal");
    expect(sphincterChartBucket({ type: "FECES", location: "POTTY", initiative: "INDEPENDENT" })).toBe("normal");
  });

  it("keeps independent daily totals for escapes and non-escapes", () => {
    const entries = buildTimeline({ abc: [], meals: [], sleep: [], medication: [], sphincter: [
      { id: "1", timestamp: "2026-11-02T09:00:00", type: "URINE", location: "ACCIDENT" },
      { id: "2", timestamp: "2026-11-02T10:00:00", type: "FECES", initiative: "ACCIDENT" },
      { id: "3", timestamp: "2026-11-02T11:00:00", type: "FECES", location: "TOILET" },
      { id: "4", timestamp: "2026-11-03T09:00:00", type: "URINE", location: "TOILET" },
    ] });
    expect(sphincterChartSeries(entries).map(({ day, escape, normal }) => ({ day, escape, normal }))).toEqual([
      { day: "2026-11-02", escape: 2, normal: 1 },
      { day: "2026-11-03", escape: 0, normal: 1 },
    ]);
  });
});