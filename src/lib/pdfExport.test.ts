import { afterEach, describe, expect, it, vi } from "vitest";
import { buildExportFile } from "./export";
import { exportSummaryPdf } from "./report";
import type { TimelineEntry } from "./logs";

const entries: TimelineEntry[] = [{
  id: "test-conducta", rowId: "test-conducta", table: "abc_events", kind: "ABC",
  at: "2026-11-02T10:00:00Z", row: { behavior: "Prueba", intensity: 2 },
  title: "Prueba", subtitle: "", initial: "C", keywords: "",
}];

afterEach(() => vi.unstubAllGlobals());

describe("PDF exports include the chart with populated records", () => {
  it("draws chart geometry in the detailed PDF", async () => {
    const { blob } = await buildExportFile("pdf", "Persona de prueba", entries);
    expect(await blob.text()).toMatch(/[-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ re\s+f/);
  });

  it("draws chart geometry in the summary PDF download", async () => {
    let downloaded: Blob | undefined;
    vi.stubGlobal("URL", {
      createObjectURL: (blob: Blob) => { downloaded = blob; return "blob:test"; },
      revokeObjectURL: vi.fn(),
    });
    const click = vi.fn();
    vi.stubGlobal("document", { createElement: () => ({ click }) });
    await exportSummaryPdf("Persona de prueba", "30 días", entries);
    expect(click).toHaveBeenCalledOnce();
    expect(downloaded).toBeDefined();
    expect(await downloaded?.text()).toMatch(/[-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ re\s+f/);
  });
});