import { describe, expect, it } from "vitest";
import { selectHistoryExport } from "./historyExportSelection";
import type { TimelineEntry } from "./logs";

const entry = (id: string, kind: TimelineEntry["kind"], day: string): TimelineEntry => ({
  id, kind, at: `${day}T12:00:00Z`, rowId: id, table: "abc_events", row: {}, title: id, subtitle: "", initial: "", keywords: "",
});
const entries = [entry("conducta", "ABC", "2026-11-01"), entry("comida", "MEAL", "2026-11-01"), entry("descanso", "SLEEP", "2026-11-02")];

describe("Selección independiente de exportación del Historial", () => {
  it("exporta solo las gráficas seleccionadas, sin añadir las fichas de la lista", () => {
    const result = selectHistoryExport(entries, { chartKinds: ["SLEEP", "MEAL"], listKinds: ["ABC"], day: null });
    expect(result.charts.map((e) => e.id)).toEqual(["comida", "descanso"]);
    expect(result.records.map((e) => e.id)).toEqual(["conducta"]);
  });
  it("no exporta registros cuando solo hay gráficas seleccionadas", () => {
    expect(selectHistoryExport(entries, { chartKinds: ["MEAL"], listKinds: [], day: null }).records).toEqual([]);
  });
  it("no exporta gráficas cuando solo hay registros seleccionados", () => {
    expect(selectHistoryExport(entries, { chartKinds: [], listKinds: ["ABC"], day: null }).charts).toEqual([]);
  });
  it("limita los registros al día visible, sin recortar las gráficas", () => {
    const result = selectHistoryExport(entries, { chartKinds: ["SLEEP", "ABC"], listKinds: ["SLEEP", "ABC"], day: "2026-11-01" });
    expect(result.records.map((e) => e.id)).toEqual(["conducta"]);
    expect(result.charts.map((e) => e.id)).toEqual(["conducta", "descanso"]);
  });
  it("incluye el contexto completo del episodio únicamente en las gráficas", () => {
    const extra = entry("inicio", "PERIOD", "2026-10-29");
    const end = entry("final", "PERIOD", "2026-11-02");
    const result = selectHistoryExport([end], { chartKinds: ["PERIOD"], listKinds: ["PERIOD"], day: null, chartEntries: [extra, end] });
    expect(result.charts.map((e) => e.id)).toEqual(["inicio", "final"]);
    expect(result.records.map((e) => e.id)).toEqual(["final"]);
  });
});