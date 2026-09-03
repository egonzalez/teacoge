export type LogKind = "SLEEP" | "MEAL" | "SPHINCTER" | "ABC" | "MEDICATION" | "WELLBEING";

export type TimelineEntry = {
  id: string;
  kind: LogKind;
  at: string;
  title: string;
  subtitle: string;
  initial: string;
  keywords: string;
  abc?: { antecedent: string; fn: string; consequence: string };
};

export const KIND_LABEL: Record<LogKind, string> = {
  SLEEP: "Sueño",
  MEAL: "Comida",
  SPHINCTER: "Esfínteres",
  ABC: "Conducta",
  MEDICATION: "Medicación",
  WELLBEING: "Ánimo",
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

const SPHINCTER_TYPE: Record<string, string> = { URINE: "Pipí", FECES: "Caca" };
const SPHINCTER_LOCATION: Record<string, string> = {
  TOILET: "en el váter",
  POTTY: "en el orinal",
  DIAPER: "en el pañal",
  ACCIDENT: "escape",
};
const SPHINCTER_INITIATIVE: Record<string, string> = {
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
      kind: "ABC",
      at: str(r["timestamp"]),
      title: str(r["behavior"]) || "Evento conductual",
      subtitle: `${ENVIRONMENT_LABEL[str(r["environment"])] ?? "Hogar"} · intensidad ${num(r["intensity"]) ?? "—"}/5`,
      initial: "C",
      keywords: `conducta crisis rabieta ${str(r["antecedent"])} ${fn}`,
      abc: {
        antecedent: str(r["antecedent"]) || "—",
        fn,
        consequence: str(r["consequence"]) || "—",
      },
    });
  }

  for (const r of data.sphincter) {
    entries.push({
      id: `sph-${str(r["id"])}`,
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
      kind: "MEAL",
      at: str(r["timestamp"]),
      title: str(r["food_description"]) || str(r["meal_type"]) || "Comida",
      subtitle: `${str(r["meal_type"]) || "Comida"}${
        num(r["amount_eaten_percentage"]) !== null
          ? ` · comió ${num(r["amount_eaten_percentage"])}%`
          : ""
      }${str(r["sensory_rejection"]) ? ` · rechazo: ${str(r["sensory_rejection"])}` : ""}`,
      initial: "A",
      keywords: `comida alimentacion desayuno cena ${str(r["sensory_rejection"])}`,
    });
  }

  for (const r of data.sleep) {
    const start = str(r["sleep_start"]);
    const end = str(r["sleep_end"]);
    const hours =
      start && end ? (new Date(end).getTime() - new Date(start).getTime()) / 3600000 : null;
    entries.push({
      id: `sleep-${str(r["id"])}`,
      kind: "SLEEP",
      at: end || start,
      title: hours ? `Durmió ${hours.toFixed(1)} h` : "Registro de sueño",
      subtitle: `${num(r["awakenings"]) ?? 0} despertares${str(r["quality"]) ? ` · ${str(r["quality"])}` : ""}`,
      initial: "S",
      keywords: "sueño dormir descanso noche despertares",
    });
  }

  for (const r of data.medication) {
    entries.push({
      id: `med-${str(r["id"])}`,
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
