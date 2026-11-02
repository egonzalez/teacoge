import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// Todas las tablas compartidas entre personas con acceso a un paciente.
const TABLES = [
  "patients",
  "patient_access",
  "patient_invites",
  "medication_plan",
  "medication_logs",
  "reminders",
  "patient_pictograms",
  "pictogram_logs",
  "visual_supports",
  "abc_events",
  "sleep_logs",
  "meal_logs",
  "sphincter_logs",
  "period_logs",
  "health_logs",
  "illness_logs",
  "wellbeing_logs",
];

/**
 * Sincroniza en tiempo real los cambios hechos desde otros dispositivos.
 * El servidor solo filtra (RLS) lo que cada usuario puede ver; los datos
 * se guardan en el dispositivo y se refrescan al llegar un cambio.
 */
export function useFamilySync(enabled: boolean) {
  const qc = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void qc.invalidateQueries(), 400);
    };
    const channel = supabase.channel(`family-sync-${Math.random().toString(36).slice(2)}`);
    for (const table of TABLES) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
    }
    channel.subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [enabled, qc]);
}
