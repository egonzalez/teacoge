import { describe, expect, it } from "vitest";
import { patientKinds } from "./logs";
describe("categorías por perfil", () => {
  it("Terapeuta solo ve Conducta", () => {
    expect(patientKinds({ sex: "FEMALE" }, { isTherapist: true })).toEqual(["ABC"]);
  });
  it.each([true, false])("otros perfiles ven todas las fichas, familia=%s", (isFamily) => {
    expect(patientKinds({ sex: "MALE", enabled_kinds: ["ABC"] }, { isFamily })).toEqual(["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION", "PERIOD"]);
    expect(patientKinds({ sex: "MALE", enabled_kinds: ["ABC", "ILLNESS"] }, { isFamily })).toContain("ILLNESS");
  });
});