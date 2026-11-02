import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export type PlanRow = {
  id: string;
  patient_id: string;
  medication_name: string;
  dose: string | null;
  schedule_time: string | null;
  administration_route: string | null;
  start_date: string | null;
  end_date: string | null;
  side_effects: string | null;
  notes: string | null;
};

export function useMedicationPlan(patientId: string | undefined) {
  return useQuery({
    queryKey: ["medication-plan", patientId],
    enabled: Boolean(patientId),
    queryFn: async (): Promise<PlanRow[]> => {
      const { data, error } = await supabase
        .from("medication_plan")
        .select("*")
        .eq("patient_id", patientId ?? "")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as PlanRow[];
    },
  });
}
