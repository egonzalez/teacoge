import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { dueReminders, type Reminder } from "@/lib/reminders";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";
import { isParentProfile } from "@/lib/parentAccess";

export function useReminders(patientId: string | undefined) {
  const { user } = useAuth();
  const { role, relation, loading } = useProfileIdentity(user?.id);
  const parent = isParentProfile(role, relation);
  return useQuery({
    queryKey: ["reminders", patientId, user?.id, role, relation],
    enabled: Boolean(patientId && user) && !loading,
    queryFn: async (): Promise<Reminder[]> => {
      const { data, error } = await supabase
        .from("reminders")
        .select("id, patient_id, title, kind, time_of_day, weekdays, note, enabled, scheduled_date, duration_minutes, repeat")
        .eq("patient_id", patientId ?? "")
        .order("time_of_day", { ascending: true });
      if (error) throw new Error(error.message);
      return ((data ?? []) as Reminder[]).filter((r) => parent || r.kind !== "MEDICATION");
    },
  });
}

/** Todos los recordatorios activos de las personas accesibles. */
export function useAllReminders(enabled: boolean) {
  const { user } = useAuth();
  const { role, relation, loading } = useProfileIdentity(user?.id);
  const parent = isParentProfile(role, relation);
  return useQuery({
    queryKey: ["reminders-all", user?.id, role, relation],
    enabled: enabled && Boolean(user) && !loading,
    refetchInterval: 5 * 60000,
    queryFn: async (): Promise<Reminder[]> => {
      const { data, error } = await supabase
        .from("reminders")
        .select("id, patient_id, title, kind, time_of_day, weekdays, note, enabled, scheduled_date, duration_minutes, repeat")
        .eq("enabled", true);
      if (error) throw new Error(error.message);
      return ((data ?? []) as Reminder[]).filter((r) => parent || r.kind !== "MEDICATION");
    },
  });
}

/** Muestra los avisos en el móvil cuando llega la hora. */
export function useReminderAlarms(
  reminders: Reminder[],
  patientName: (id: string) => string,
) {
  useEffect(() => {
    if (!reminders.length) return;
    const tick = () => dueReminders(reminders, patientName);
    tick();
    const id = setInterval(tick, 30000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reminders, patientName]);
}
