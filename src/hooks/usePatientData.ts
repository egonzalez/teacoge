import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { buildTimeline, type TimelineEntry } from "@/lib/logs";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";
import { isParentProfile } from "@/lib/parentAccess";

export type Patient = {
  id: string;
  first_name: string;
  birth_date: string | null;
  sensory_notes: string | null;
  sensory_difficulties: unknown;
  behaviors: unknown;
  photo_path: string | null;
  created_by: string;
  sex: string | null;
  enabled_kinds: string[] | null;
};


const LOG_TABLES = [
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

export function usePatients(enabled: boolean) {
  return useQuery({
    queryKey: ["patients"],
    enabled,
    queryFn: async (): Promise<Patient[]> => {
      const { data, error } = await supabase
        .from("patients")
        .select(
          "id, first_name, birth_date, sensory_notes, sensory_difficulties, behaviors, photo_path, created_by, sex, enabled_kinds",
        )
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Patient[];
    },
  });
}

export type PatientLogs = {
  entries: TimelineEntry[];
  abc: Record<string, unknown>[];
  sleep: Record<string, unknown>[];
  meals: Record<string, unknown>[];
  sphincter: Record<string, unknown>[];
  period: Record<string, unknown>[];
};

export function usePatientLogs(patientId: string | undefined) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { role, relation, loading: roleLoading } = useProfileIdentity(user?.id);
  const therapist = role === "THERAPIST";
  const parent = isParentProfile(role, relation);

  const query = useQuery({
    queryKey: ["logs", patientId, user?.id, role, relation],
    enabled: Boolean(patientId) && !roleLoading,
    queryFn: async (): Promise<PatientLogs> => {
      const pick = (table: (typeof LOG_TABLES)[number]) =>
        (therapist && table !== "abc_events") || (table === "medication_logs" && !parent) ? Promise.resolve({ data: [], error: null }) : supabase.from(table).select("*").eq("patient_id", patientId ?? "").limit(500);

      const [abc, sph, meals, sleep, meds, period, pictograms, health, illness] = await Promise.all([
        pick("abc_events"),
        pick("sphincter_logs"),
        pick("meal_logs"),
        pick("sleep_logs"),
        pick("medication_logs"),
        pick("period_logs"),
        pick("pictogram_logs"),
        pick("health_logs"),
        pick("illness_logs"),
      ]);

      for (const res of [abc, sph, meals, sleep, meds, period, pictograms, health, illness]) {
        if (res.error) throw new Error(res.error.message);
      }

      const rows = (r: { data: unknown }) => (r.data ?? []) as Record<string, unknown>[];

      return {
        entries: buildTimeline({
          abc: rows(abc),
          sphincter: rows(sph),
          meals: rows(meals),
          sleep: rows(sleep),
          medication: rows(meds),
          period: rows(period),
          pictograms: rows(pictograms),
          health: rows(health),
          illness: rows(illness),
        }),
        abc: rows(abc),
        sleep: rows(sleep),
        meals: rows(meals),
        sphincter: rows(sph),
        period: rows(period),
      };
    },
  });

  useEffect(() => {
    if (!patientId) return;
    const channel = supabase.channel(`logs-${patientId}-${Math.random().toString(36).slice(2)}`);
    for (const table of LOG_TABLES) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        queryClient.invalidateQueries({ queryKey: ["logs", patientId] });
      });
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [patientId, queryClient]);

  return query;
}
