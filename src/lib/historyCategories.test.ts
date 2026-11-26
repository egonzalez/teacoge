import { describe, expect, it } from "vitest";
import { historyCategories } from "./historyCategories";

describe("history categories", () => {
  it("includes every current record card in the history", () => {
    expect(historyCategories(false, true).kinds).toEqual(["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION", "PERIOD", "ILLNESS"]);
  });
  it("preserves the four current combined chart categories", () => {
    expect(historyCategories().combinedKinds).toEqual(["ABC", "SPHINCTER", "PERIOD", "ILLNESS"]);
  });
  it("keeps therapist history and charts restricted to behavior", () => {
    expect(historyCategories(true)).toEqual({ kinds: ["ABC"], combinedKinds: ["ABC"] });
  });
  it("excludes medication for nonparents while keeping the other history categories", () => {
    expect(historyCategories(false, false).kinds).toEqual(["ABC", "SLEEP", "MEAL", "SPHINCTER", "PERIOD", "ILLNESS"]);
  });
});