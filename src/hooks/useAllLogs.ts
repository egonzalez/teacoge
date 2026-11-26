import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { buildTimeline, type TimelineEntry } from "@/lib/logs";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";
import { isParentProfile } from "@/lib/parentAccess";

export type HistoryEntry = TimelineEntry & { patientId: string };

const TABLES = [
  "abc_events",
  "sphincter_logs",
  "meal_logs",
  "sleep_logs",
  "medication_logs",
  "period_logs",
  "pictogram_logs",
  "health_logs",
  "illness_logs",
] as const;

type Row = Record<string, unknown>;

export function useAllLogs(enabled: boolean) {
  const { user } = useAuth();
  const { role, relation, loading: roleLoading } = useProfileIdentity(user?.id);
  const parent = isParentProfile(role, relation);
  return useQuery({
    queryKey: ["history", user?.id, role, relation],
    enabled: enabled && !roleLoading,
    queryFn: async (): Promise<HistoryEntry[]> => {
      const results = await Promise.all(
        TABLES.map((t) => (role === "THERAPIST" && t !== "abc_events") || (t === "medication_logs" && !parent) ? Promise.resolve({ data: [], error: null }) : supabase.from(t).select("*").limit(2000)),
      );
      for (const res of results) if (res.error) throw new Error(res.error.message);

      const [abc, sph, meals, sleep, meds, period, pictograms, health, illness] = results.map((r) => (r.data ?? []) as Row[]);
      const ids = new Set<string>();
      for (const rows of [abc, sph, meals, sleep, meds, period, pictograms, health, illness])
        for (const row of rows ?? []) ids.add(String(row["patient_id"]));

      const out: HistoryEntry[] = [];
      for (const id of ids) {
        const of = (rows: Row[] | undefined) =>
          (rows ?? []).filter((r) => String(r["patient_id"]) === id);
        const entries = buildTimeline({
          abc: of(abc),
          sphincter: of(sph),
          meals: of(meals),
          sleep: of(sleep),
          medication: of(meds),
          period: of(period),
          pictograms: of(pictograms),
          health: of(health),
          illness: of(illness),
        });
        for (const e of entries) out.push({ ...e, patientId: id });
      }
      return out.sort((a, b) => (a.at < b.at ? 1 : -1));
    },
  });
}
