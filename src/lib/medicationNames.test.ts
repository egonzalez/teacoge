import { describe, expect, it } from "vitest";

import { existingMedicationNames } from "./medicationNames";

describe("existingMedicationNames", () => {
  it("quita duplicados, vacíos y nulos, y ordena en español", () => {
    expect(
      existingMedicationNames(["Risperidona", "Risperidona", "", "   ", null, undefined, "Melatonina"]),
    ).toEqual(["Melatonina", "Risperidona"]);
  });

  it("no repite el mismo nombre escrito con otras mayúsculas y conserva la primera forma", () => {
    expect(existingMedicationNames(["risperidona", "Risperidona", "RISPERIDONA"])).toEqual(["risperidona"]);
  });

  it("ordena ignoring acentos", () => {
    expect(existingMedicationNames(["melatonina", "Ámpira", "Variargil"])).toEqual([
      "Ámpira",
      "melatonina",
      "Variargil",
    ]);
  });
});
