import { describe, expect, it } from "vitest";
import { allowedPeriodPhases } from "./logs";

describe("allowedPeriodPhases", () => {
  it("sin registros previos solo permite Inicio", () => expect(allowedPeriodPhases(null)).toEqual(["START"]));
  it("tras Inicio permite Medio o Final", () => expect(allowedPeriodPhases("START")).toEqual(["MIDDLE", "END"]));
  it("tras Medio permite Medio o Final", () => expect(allowedPeriodPhases("MIDDLE")).toEqual(["MIDDLE", "END"]));
  it("tras Final reinicia el ciclo", () => expect(allowedPeriodPhases("END")).toEqual(["START"]));
});

import { periodCycles } from "./logs";
describe("periodCycles", () => {
  it("cuenta los días entre inicios de menstruación", () => {
    const e = (at: string, phase: string) => ({ kind: "PERIOD" as const, at, row: { phase } });
    const r = periodCycles([e("2026-10-01T10:00:00Z", "START"), e("2026-10-03T10:00:00Z", "END"), e("2026-10-29T08:00:00Z", "START")]);
    expect(r.map((c) => c.daysSincePrevious)).toEqual([null, 28]);
  });
});
