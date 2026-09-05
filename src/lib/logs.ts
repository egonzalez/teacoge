export type LogKind = "SLEEP" | "MEAL" | "SPHINCTER" | "ABC" | "MEDICATION" | "WELLBEING";

export type LogTable =
  | "sleep_logs"
  | "meal_logs"
  | "sphincter_logs"
  | "abc_events"
  | "medication_logs"
  | "wellbeing_logs";

export type TimelineEntry = {
  id: string;
  rowId: string;
  table: LogTable;
  row: Record<string, unknown>;
  kind: LogKind;
  at: string;
  title: string;
  subtitle: string;
  initial: string;
  keywords: string;
  abc?: {
    antecedent: string;
    triggers: string;
    consequence: string;
    regulation: string;
    fn: string;
  };
};

export const KIND_LABEL: Record<LogKind, string> = {
  SLEEP: "Descanso",
  MEAL: "Alimentación",
  SPHINCTER: "Esfínteres",
  ABC: "Crisis",
  MEDICATION: "Medicación",
  WELLBEING: "Ánimo",
};

export const KIND_TABLE: Record<LogKind, LogTable> = {
  SLEEP: "sleep_logs",
  MEAL: "meal_logs",
  SPHINCTER: "sphincter_logs",
  ABC: "abc_events",
  MEDICATION: "medication_logs",
  WELLBEING: "wellbeing_logs",
};

export const KIND_ACCENT: Record<LogKind, { dot: string; tile: string; chip: string }> = {
  SLEEP: { dot: "bg-sky", tile: "bg-sky/15 text-sky", chip: "bg-sky/15 text-sky" },
  MEAL: {
    dot: "bg-butter",
    tile: "bg-butter/25 text-butter-ink",
    chip: "bg-butter/25 text-butter-ink",
  },
  SPHINCTER: { dot: "bg-mint", tile: "bg-mint/15 text-mint", chip: "bg-mint/15 text-mint" },
  ABC: { dot: "bg-berry", tile: "bg-berry/15 text-berry", chip: "bg-berry/15 text-berry" },
  MEDICATION: { dot: "bg-coral", tile: "bg-coral/15 text-coral", chip: "bg-coral/15 text-coral" },
  WELLBEING: { dot: "bg-mint", tile: "bg-mint/15 text-mint", chip: "bg-mint/15 text-mint" },
};

export const FUNCTION_LABEL: Record<string, string> = {
  ESCAPE: "Escape",
  TANGIBLE: "Tangible",
  SENSORY: "Sensorial",
  ATTENTION: "Atención",
  UNKNOWN: "Sin determinar",
};

export const ENVIRONMENT_LABEL: Record<string, string> = {
  HOME: "Hogar",
  SCHOOL: "Escuela",
  OTHER: "Otro",
};

export const SPHINCTER_TYPE: Record<string, string> = { URINE: "Pipí", FECES: "Caca" };
export const SPHINCTER_LOCATION: Record<string, string> = {
  TOILET: "en el váter",
  POTTY: "en el orinal",
  DIAPER: "en el pañal",
  ACCIDENT: "escape",
};
export const SPHINCTER_INITIATIVE: Record<string, string> = {
  INDEPENDENT: "autónomo",
  PROMPTED: "con ayuda",
  ACCIDENT: "accidente",
};

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

export function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : null);

export function buildTimeline(data: {
  abc: Row[];
  sphincter: Row[];
  meals: Row[];
  sleep: Row[];
  medication: Row[];
  wellbeing: Row[];
}): TimelineEntry[] {
  const entries: TimelineEntry[] = [];

  for (const r of data.abc) {
    const fn = FUNCTION_LABEL[str(r["inferred_function"])] ?? "Sin determinar";
    entries.push({
      id: `abc-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "abc_events",
      row: r,
      kind: "ABC",
      at: str(r["timestamp"]),
      title: str(r["behavior"]) || "Evento conductual",
      subtitle: `${ENVIRONMENT_LABEL[str(r["environment"])] ?? "Hogar"} · intensidad ${num(r["intensity"]) ?? "—"}/5`,
      initial: "C",
      keywords: `conducta crisis rabieta ${str(r["antecedent"])} ${str(r["triggers"])} ${fn}`,
      abc: {
        antecedent: str(r["antecedent"]) || "—",
        triggers: str(r["triggers"]) || "—",
        consequence: str(r["consequence"]) || "—",
        regulation: str(r["regulation"]) || "—",
        fn,
      },
    });
  }

  for (const r of data.sphincter) {
    entries.push({
      id: `sph-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "sphincter_logs",
      row: r,
      kind: "SPHINCTER",
      at: str(r["timestamp"]),
      title: `${SPHINCTER_TYPE[str(r["type"])] ?? "Registro"} ${SPHINCTER_LOCATION[str(r["location"])] ?? ""}`.trim(),
      subtitle: `${SPHINCTER_INITIATIVE[str(r["initiative"])] ?? "—"}${
        num(r["bristol_scale"]) ? ` · Bristol ${num(r["bristol_scale"])}` : ""
      }`,
      initial: "E",
      keywords: "esfinteres pipi caca orinal pañal baño",
    });
  }

  for (const r of data.meals) {
    entries.push({
      id: `meal-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "meal_logs",
      row: r,
      kind: "MEAL",
      at: str(r["timestamp"]),
      title: str(r["food_description"]) || str(r["meal_type"]) || "Alimentación",
      subtitle: `${str(r["meal_type"]) || "Alimentación"}${
        num(r["amount_eaten_percentage"]) !== null
          ? ` · comió ${num(r["amount_eaten_percentage"])}%`
          : ""
      }${str(r["sensory_rejection"]) ? ` · rechazo: ${str(r["sensory_rejection"])}` : ""}`,
      initial: "A",
      keywords: `alimentacion comida desayuno cena ${str(r["sensory_rejection"])}`,
    });
  }

  for (const r of data.sleep) {
    const start = str(r["sleep_start"]);
    const end = str(r["sleep_end"]);
    const hours =
      start && end ? (new Date(end).getTime() - new Date(start).getTime()) / 3600000 : null;
    entries.push({
      id: `sleep-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "sleep_logs",
      row: r,
      kind: "SLEEP",
      at: end || start,
      title: hours ? `Descansó ${hours.toFixed(1)} h` : "Registro de descanso",
      subtitle: `${num(r["awakenings"]) ?? 0} despertares${
        num(r["quality"]) ? ` · calidad ${num(r["quality"])}/5` : ""
      }`,
      initial: "D",
      keywords: "descanso sueño dormir noche despertares",
    });
  }

  for (const r of data.medication) {
    entries.push({
      id: `med-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "medication_logs",
      row: r,
      kind: "MEDICATION",
      at: str(r["administered_time"]) || str(r["scheduled_time"]),
      title: str(r["medication_name"]) || "Medicación",
      subtitle: `${str(r["dose"]) || "dosis registrada"}${
        str(r["side_effects"]) ? ` · efectos: ${str(r["side_effects"])}` : ""
      }`,
      initial: "M",
      keywords: `medicacion medicina dosis ${str(r["medication_name"])}`,
    });
  }

  for (const r of data.wellbeing) {
    entries.push({
      id: `well-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "wellbeing_logs",
      row: r,
      kind: "WELLBEING",
      at: str(r["timestamp"]),
      title: str(r["mood"]) || str(r["support_request"]) || "Estado de ánimo",
      subtitle: str(r["support_request"]) ? "Apoyo solicitado" : "Autorregistro",
      initial: "Á",
      keywords: "animo emocion calma descanso ruido",
    });
  }

  return entries
    .filter((e) => e.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}
