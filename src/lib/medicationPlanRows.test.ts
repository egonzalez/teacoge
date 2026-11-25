import { describe, expect, it } from "vitest";

import { planGrid } from "./export";
import { buildPlanTable, NO_TIME_LABEL } from "./medicationPlanRows";

const row = (id: string, medication_name: string, schedule_time: string | null, dose: string | null) => ({
  id,
  medication_name,
  schedule_time,
  dose,
  administration_route: null,
  start_date: null,
  end_date: null,
  side_effects: null,
  notes: null,
});

describe("Tabla de la pauta de medicación", () => {
  it("mantiene una fila por hora, ordenadas en orden del día", () => {
    const { entries } = buildPlanTable([
      row("a", "Risperidona", "Tarde", "0.5ml"),
      row("b", "Risperidona", "08:00", "0.5ml"),
    ]);
    expect(entries.map((entry) => entry.label)).toEqual(["08:00", "Tarde"]);
  });

  it("da una fila editable a los medicamentos guardados sin hora", () => {
    const rows = [
      row("a", "Risperidona", "08:00", "0.5ml"),
      row("b", "Melatonina", null, "5mg"),
    ];
    const { medicines, entries } = buildPlanTable(rows);
    expect(medicines).toContain("Melatonina");

    const noTime = entries.find((entry) => entry.time === null);
    expect(noTime?.label).toBe(NO_TIME_LABEL);
    expect(noTime?.cells[medicines.indexOf("Melatonina")]).toMatchObject({ id: "b", dose: "5mg" });
    expect(noTime?.cells[medicines.indexOf("Risperidona")]).toBeNull();
  });

  it("no añade la fila sin hora cuando todas las tomas tienen hora", () => {
    const { entries } = buildPlanTable([row("a", "Risperidona", "08:00", "0.5ml")]);
    expect(entries.map((entry) => entry.time)).toEqual(["08:00"]);
  });
});

describe("Cuadrante exportado de la pauta", () => {
  it("incluye la fila Sin hora con la dosis del medicamento sin hora", () => {
    const { head, body } = planGrid([
      row("a", "Risperidona", "08:00", "0.5ml"),
      row("b", "Melatonina", null, "5mg"),
    ]);
    expect(head).toEqual(["Hora", "Risperidona", "Melatonina"]);
    expect(body).toEqual([
      ["08:00", "0.5ml", ""],
      [NO_TIME_LABEL, "", "5mg"],
    ]);
  });
});
