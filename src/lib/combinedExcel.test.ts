import { afterEach, describe, expect, it, vi } from "vitest";
import { writeFileSync } from "node:fs";
import { combinedDailyRows, exportCombinedExcel } from "./combinedExcel";
import type { TimelineEntry } from "./logs";

const e = (kind: TimelineEntry["kind"], at: string, row: Record<string, unknown>): TimelineEntry => ({
  id: at + kind, rowId: at, table: "abc_events", kind, at, row, title: "", subtitle: "", initial: "", keywords: "",
});
const entries = [
  e("PERIOD", "2026-10-01T09:00:00Z", { phase: "START", flow: "HEAVY" }),
  e("PERIOD", "2026-10-03T09:00:00Z", { phase: "END", flow: "LIGHT" }),
  e("ABC", "2026-10-02T10:00:00Z", { behavior: "Grito", intensity: 4 }),
  e("ABC", "2026-10-05T10:00:00Z", { behavior: "Grito", intensity: 1 }),
];
afterEach(() => vi.unstubAllGlobals());

describe("Excel del historial conjunto", () => {
  it("marca como día de regla todo el episodio, de inicio a fin", () => {
    const rows = combinedDailyRows(entries);
    expect(rows.filter((r) => r.period).map((r) => r.day)).toEqual(["2026-10-01", "2026-10-02", "2026-10-03"]);
    expect(rows.find((r) => r.day === "2026-10-02")?.level).toBe(4);
  });
  it("crea las cuatro hojas", async () => {
    vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: vi.fn() });
    vi.stubGlobal("document", { createElement: () => ({ click: vi.fn(), remove: vi.fn() }), body: { appendChild: vi.fn() } });
    const { blob } = await exportCombinedExcel("Prueba", "Todo", entries);
    if (process.env["XLSX_OUT"]) writeFileSync(process.env["XLSX_OUT"], Buffer.from(await blob.arrayBuffer()));
    const XLSX = await import("xlsx");
    expect(XLSX.read(await blob.arrayBuffer()).SheetNames).toEqual(["Registros", "Calendario", "Gráfica", "Patrones"]);
  });
});
