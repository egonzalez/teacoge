import type { LogKind, TimelineEntry } from "./logs";

export type HistoryExportSelection = {
  chartKinds: LogKind[];
  listKinds: LogKind[];
  day: string | null;
  chartEntries?: TimelineEntry[];
};

/** Keep chart context separate from the visible record list, including its day filter. */
export function selectHistoryExport(entries: TimelineEntry[], selection?: HistoryExportSelection) {
  const kinds = [...new Set(entries.map((entry) => entry.kind))];
  const chartKinds = selection?.chartKinds ?? kinds;
  const listKinds = selection?.listKinds ?? kinds;
  return {
    chartKinds,
    charts: (selection?.chartEntries ?? entries).filter((entry) => chartKinds.includes(entry.kind)),
    records: entries.filter((entry) => listKinds.includes(entry.kind) && (!selection?.day || entry.at.slice(0, 10) === selection.day)),
  };
}