import { createContext, useContext, type ReactNode } from "react";

import type { TimelineEntry } from "@/lib/logs";

type ExportTarget = { patientName: string; entries: TimelineEntry[] } | null;

const ExportContext = createContext<ExportTarget>(null);

export function ExportProvider({ value, children }: { value: ExportTarget; children: ReactNode }) {
  return <ExportContext.Provider value={value}>{children}</ExportContext.Provider>;
}

export function useExportTarget() {
  return useContext(ExportContext);
}
