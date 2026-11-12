import { describe, expect, it, vi } from "vitest";
import { jsPDF } from "jspdf";
import { drawModernCharts } from "./pdfCharts";
import type { TimelineEntry } from "./logs";

const illness = (day: string, row: Record<string, unknown>) => ({ kind: "ILLNESS", at: `${day}T12:00:00Z`, row }) as TimelineEntry;
describe("PDF illness dates and measured geometry", () => {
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
  it("never draws a connecting fever curve between distinct episodes", () => {
    const doc = new jsPDF({ unit: "pt" });
    const lines = vi.spyOn(doc, "lines");
    const rect = vi.spyOn(doc, "rect");
    drawModernCharts(doc, [illness("2026-11-03", { fever: 38 }), illness("2026-11-10", { fever: 39 })], 40, 40, 515);
    expect(lines.mock.calls.filter((call) => call[5] === false)).toHaveLength(0);
    expect(rect.mock.calls.filter((call) => call[2] === 4.4 && call[3] > 4.4)).toHaveLength(2);
  });
});
