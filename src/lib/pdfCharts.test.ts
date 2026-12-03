import { describe, expect, it, vi } from "vitest";
import { jsPDF } from "jspdf";
import { drawModernCharts } from "./pdfCharts";
import type { TimelineEntry } from "./logs";

const illness = (day: string, row: Record<string, unknown>) => ({ kind: "ILLNESS", at: `${day}T12:00:00Z`, row }) as TimelineEntry;
describe("PDF illness dates and measured geometry", () => {
  it("keeps each menstrual curve within its own episode in PDF geometry", () => {
    const doc = new jsPDF({ unit: "pt" });
    const lines = vi.spyOn(doc, "lines");
    const rows = [
      { kind: "PERIOD", at: "2026-11-01T12:00:00Z", row: { phase: "START", flow: "HEAVY" } },
      { kind: "PERIOD", at: "2026-11-03T12:00:00Z", row: { phase: "END", flow: "LIGHT" } },
      { kind: "PERIOD", at: "2026-11-04T12:00:00Z", row: { phase: "START", flow: "MEDIUM" } },
      { kind: "PERIOD", at: "2026-11-06T12:00:00Z", row: { phase: "END", flow: "LIGHT" } },
    ].map((e): TimelineEntry => ({ ...e, kind: "PERIOD", id: e.at, rowId: e.at, table: "period_logs", title: "Menstruación", subtitle: "", initial: "M", keywords: "" }));
    drawModernCharts(doc, rows, 40, 40, 515);
    const curves = lines.mock.calls.filter((call) => call[5] === false);
    expect(curves).toHaveLength(4); // Fill stroke and marker stroke for each of the two paths.
    expect(curves.every((call) => call[0].length === 1)).toBe(true);
    expect(new Set(curves.map((call) => call[1])).size).toBe(2);
  });
  it("draws two date-only markers for a 3–7 November illness without fever", () => {
    const doc = new jsPDF({ unit: "pt" });
    const rect = vi.spyOn(doc, "rect");
    const lines = vi.spyOn(doc, "lines");
    drawModernCharts(doc, [illness("2026-11-03", { illness_end: "2026-11-07T12:00:00Z" })], 40, 40, 515);
    const markers = rect.mock.calls.filter((call) => call[2] === 8 && call[3] === 8);
    expect(markers).toHaveLength(2);
    expect(markers[1]?.[0]).toBeGreaterThan(markers[0]?.[0] ?? Infinity);
    expect(lines.mock.calls.filter((call) => call[5] === false)).toHaveLength(0);
  });
  it("puts the combined chart on a landscape page and every chart and calendar page in landscape", () => {
    const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
    drawModernCharts(doc, [illness("2026-11-03", { fever: 38 })], 40, 40, 515);
    const sizes = Array.from({ length: doc.getNumberOfPages() }, (_, i) => {
      doc.setPage(i + 1);
      return [doc.internal.pageSize.getWidth(), doc.internal.pageSize.getHeight()] as const;
    });
    expect(sizes.length).toBeGreaterThan(1);
    expect(sizes.every(([w, h]) => w > h)).toBe(true);
  });
  it("never draws a connecting fever curve between distinct episodes", () => {
    const doc = new jsPDF({ unit: "pt" });
    const lines = vi.spyOn(doc, "lines");
    const rect = vi.spyOn(doc, "rect");
    drawModernCharts(doc, [illness("2026-11-03", { fever: 38 }), illness("2026-11-10", { fever: 39 })], 40, 40, 515);
    expect(lines.mock.calls.filter((call) => call[5] === false)).toHaveLength(0);
    expect(rect.mock.calls.filter((call) => call[2] === 4.4 && call[3] > 4.4)).toHaveLength(2);
  });
});
