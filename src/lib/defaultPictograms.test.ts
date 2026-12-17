import { describe, expect, it } from "vitest";
import { defaultPictograms } from "./defaultPictograms";

describe("empty pictogram board", () => {
  it("offers exactly Agua, Baño and Descansar with their playable phrases", () => {
    expect(defaultPictograms(0, true)).toEqual([
      { symbol_id: 3022, label: "Agua", phrase: "Quiero agua" },
      { symbol_id: 2870, label: "Baño", phrase: "Quiero ir al baño" },
      { symbol_id: 3318, label: "Descansar", phrase: "Quiero descansar" },
    ]);
  });

  it("does not add basics to a saved selection, including own images", () => {
    expect(defaultPictograms(1, true)).toEqual([]);
    expect(defaultPictograms(3, true)).toEqual([]);
  });

  it("does not treat pending or failed reads as an empty selection", () => {
    expect(defaultPictograms(0, false)).toEqual([]);
  });
});