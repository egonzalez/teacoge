import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";
import { isParentProfile } from "@/lib/parentAccess";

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
  const { user } = useAuth();
  const { role, relation, loading } = useProfileIdentity(user?.id);
  const allowed = isParentProfile(role, relation);
  return useQuery({
    queryKey: ["medication-plan", patientId, user?.id, role, relation],
    enabled: Boolean(patientId && user) && !loading && allowed,
    queryFn: async (): Promise<PlanRow[]> => {
      if (!allowed) return [];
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
