import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// Tablas compartidas por la familia → claves de caché a refrescar al cambiar.
const TABLES: Record<string, string[][]> = {
  patients: [["patients"]],
  medication_plan: [["medication-plan"]],
  reminders: [["reminders"], ["reminders-all"]],
  patient_pictograms: [["patient-pictograms"]],
  visual_supports: [["visual-supports"]],
  patient_access: [["access"], ["my-access"]],
};

/** Sincroniza automáticamente los cambios hechos por otros familiares. */
export function useFamilySync(enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const channel = supabase.channel("family-sync");
    for (const [table, keys] of Object.entries(TABLES)) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        for (const key of keys) void qc.invalidateQueries({ queryKey: key });
        if (table !== "patients") void qc.invalidateQueries({ queryKey: ["history"] });
      });
    }
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, qc]);
}
