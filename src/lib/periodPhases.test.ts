import { describe, expect, it } from "vitest";
import { allowedPeriodPhases } from "./logs";

describe("allowedPeriodPhases", () => {
  it("sin registros previos solo permite Inicio", () => expect(allowedPeriodPhases(null)).toEqual(["START"]));
  it("tras Inicio permite Medio o Final", () => expect(allowedPeriodPhases("START")).toEqual(["MIDDLE", "END"]));
  it("tras Medio permite Medio o Final", () => expect(allowedPeriodPhases("MIDDLE")).toEqual(["MIDDLE", "END"]));
  it("tras Final reinicia el ciclo", () => expect(allowedPeriodPhases("END")).toEqual(["START"]));
});
