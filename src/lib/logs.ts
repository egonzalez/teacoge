export type LogKind =
  | "SLEEP"
  | "MEAL"
  | "SPHINCTER"
  | "ABC"
  | "MEDICATION"
  | "PERIOD"
  | "PICTOGRAM"
  | "HEALTH"
  | "ILLNESS";

export type LogTable =
  | "sleep_logs"
  | "meal_logs"
  | "sphincter_logs"
  | "abc_events"
  | "medication_logs"
  | "period_logs"
  | "pictogram_logs"
  | "health_logs"
  | "illness_logs";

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
  MEAL: "Comida",
  SPHINCTER: "Esfínteres",
  ABC: "Conducta",
  MEDICATION: "Medicación",
  PERIOD: "Menstruación",
  PICTOGRAM: "Comunicación",
  HEALTH: "Salud",
  ILLNESS: "Enfermedad",
};

export const KIND_TABLE: Record<LogKind, LogTable> = {
  SLEEP: "sleep_logs",
  MEAL: "meal_logs",
  SPHINCTER: "sphincter_logs",
  ABC: "abc_events",
  MEDICATION: "medication_logs",
  PERIOD: "period_logs",
  PICTOGRAM: "pictogram_logs",
  HEALTH: "health_logs",
  ILLNESS: "illness_logs",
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
  PERIOD: { dot: "bg-berry", tile: "bg-berry/25 text-berry", chip: "bg-berry/25 text-berry" },
  PICTOGRAM: { dot: "bg-mint", tile: "bg-mint/15 text-mint", chip: "bg-mint/15 text-mint" },
  HEALTH: { dot: "bg-coral", tile: "bg-coral/15 text-coral", chip: "bg-coral/15 text-coral" },
  ILLNESS: { dot: "bg-sky", tile: "bg-sky/15 text-sky", chip: "bg-sky/15 text-sky" },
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
  STREET: "Calle",
  PARK: "Parque",
  OTHER: "Otro",
};

/** Conductas frecuentes que se pueden elegir al registrar. */
export const BEHAVIOR_GROUPS: { label: string; items: readonly string[] }[] = [
  {
    label: "Habituales",
    items: [
      "Lanzarse contra algo",
      "Darse en las articulaciones contra algo",
      "Darle en las articulaciones contra sí misma/o",
      "Apretarse fuerte y arañarse",
      "Apretar a los demás (pellizco)",
      "Risa descontrolada",
      "Agitación",
      "Ecolalia constante (cantar)",
      "Escaparse",
      "Darse a sí misma/o",
      "Estimulación con la voz",
      "Golpear a los demás",
      "Acatasia",
    ],
  },
  { label: "Autoagresión", items: ["Golpearse la cabeza con las manos", "Golpearse la cabeza contra superficies", "Morderse las manos o brazos", "Tirarse del pelo", "Rascarse hasta hacerse daño", "Darse bofetadas", "Pellizcarse", "Introducirse objetos en la boca de forma repetitiva"] },
  { label: "Agresión a otros", items: ["Empujar a otras personas", "Golpear a otras personas", "Morder a otras personas", "Tirar objetos a otras personas", "Arañar a otras personas", "Tirar del pelo a otras personas", "Invadir el espacio personal de forma brusca"] },
  { label: "Conductas de fuga o evitación", items: ["Salir corriendo del aula", "Intentar abandonar el centro", "Esconderse", "Negarse a seguir al grupo", "Alejarse sin avisar", "Encerrarse en una estancia"] },
  { label: "Estereotipias motoras", items: ["Aleteo de manos", "Balanceo del cuerpo", "Saltos repetitivos", "Giro sobre sí mismo", "Movimiento repetitivo de dedos delante de los ojos", "Caminar de puntillas", "Correr en círculos", "Sacudir objetos repetidamente"] },
  { label: "Estimulación sensorial", items: ["Mirar objetos giratorios", "Acercar objetos a los ojos", "Oler objetos constantemente", "Buscar presión profunda", "Taparse los oídos", "Emitir sonidos repetitivos", "Buscar luces o reflejos", "Frotar superficies continuamente"] },
  { label: "Comunicación y lenguaje", items: ["Ecolalia inmediata", "Ecolalia diferida", "Repetición insistente de preguntas", "Monólogos sobre intereses específicos", "Gritos para comunicarse", "Negativa a responder", "Cambio brusco de tema", "Uso repetitivo de frases aprendidas"] },
  { label: "Regulación emocional", items: ["Llanto prolongado", "Gritos intensos", "Rabieta o crisis conductual", "Tirarse al suelo", "Bloqueo o inmovilidad", "Risa inadecuada al contexto", "Agitación psicomotora", "Conducta desafiante ante demandas"] },
  { label: "Rigidez e intereses restringidos", items: ["Insistencia en mantener rutinas", "Malestar ante cambios inesperados", "Alineación de objetos", "Ordenación compulsiva de materiales", "Fijación en un tema concreto", "Revisión repetitiva de los mismos objetos", "Necesidad de realizar rituales"] },
  { label: "Otras conductas frecuentes", items: ["Romper material", "Lanzar objetos", "Golpear puertas o muebles", "Desvestirse de forma inapropiada", "Negativa a participar en actividades", "Permanecer aislado del grupo", "Acercamiento excesivo a desconocidos", "Manipulación repetitiva de objetos"] },
];

/** Todas las conductas de la lista, sin duplicados; la más larga primero para reconocer registros guardados. */
export const BEHAVIOR_CHOICES: string[] = [...new Set(BEHAVIOR_GROUPS.flatMap((g) => g.items))].sort((x, y) => y.length - x.length);

export const PERIOD_PHASE: Record<string, string> = {
  START: "Inicio",
  MIDDLE: "Día del medio",
  END: "Final",
};

/** Fases permitidas según el registro anterior: Inicio → Medio/Final, Medio → Medio/Final, Final → Inicio. */
export function allowedPeriodPhases(previous: string | null | undefined): string[] {
  if (previous === "START" || previous === "MIDDLE") return ["MIDDLE", "END"];
  return ["START"];
}

/** Inicios de menstruación ordenados con los días transcurridos desde el inicio anterior. */
export function periodCycles(entries: { kind: LogKind; at: string; row: Record<string, unknown> }[]) {
  const starts = entries
    .filter((e) => e.kind === "PERIOD" && e.row["phase"] === "START" && e.at)
    .map((e) => e.at)
    .sort();
  return starts.map((at, i) => {
    const prev = starts[i - 1];
    const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    return { at, daysSincePrevious: prev ? Math.round((day(at) - day(prev)) / 86400000) : null };
  });
}

export const PERIOD_FLOW: Record<string, string> = {
  LIGHT: "Sangrado leve",
  MEDIUM: "Sangrado moderado",
  HEAVY: "Sangrado abundante",
};

/** Tarjetas de registro disponibles para una persona. */
export const ALL_KINDS: LogKind[] = ["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION", "PERIOD", "ILLNESS"];

export function patientKinds(
  patient?: {
    sex?: string | null;
    enabled_kinds?: string[] | null;
  },
  opts?: { isFamily?: boolean; isTherapist?: boolean },
): LogKind[] {
  if (opts?.isTherapist) return ["ABC"];
  const saved = patient?.enabled_kinds;
  return ALL_KINDS.filter((kind) => {
    if (kind === "MEDICATION" && opts?.isFamily !== true) return false;
    if (kind === "PERIOD" && patient?.sex !== "FEMALE") return false;
    return saved == null || saved.includes(kind);
  });
}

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

/** Color de un registro de esfínteres: escape de pipí rojo, pipí normal verde, caca marrón claro. */
export function sphincterTone(row: Record<string, unknown>): "escape" | "normal" | "feces" {
  if (row["type"] === "FECES") return "feces";
  if (row["location"] === "ACCIDENT" || row["initiative"] === "ACCIDENT") return "escape";
  return "normal";
}

export const SPHINCTER_TONE_TILE: Record<"escape" | "normal" | "feces", string> = {
  escape: "bg-berry/20 text-berry",
  normal: "bg-mint/20 text-mint",
  feces: "bg-clay/25 text-clay",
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
  period?: Row[];
  pictograms?: Row[];
  health?: Row[];
  illness?: Row[];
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
      title: str(r["food_description"]) || str(r["meal_type"]) || "Comida",
      subtitle: `${str(r["meal_type"]) || "Comida"}${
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


  for (const r of data.period ?? []) {
    const start = str(r["period_start"]);
    const end = str(r["period_end"]);
    entries.push({
      id: `period-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "period_logs",
      row: r,
      kind: "PERIOD",
      at: start,
      title: PERIOD_PHASE[str(r["phase"])] ? `Menstruación · ${PERIOD_PHASE[str(r["phase"])]}` : end ? "Menstruación (con fin registrado)" : "Menstruación",
      subtitle: `${PERIOD_FLOW[str(r["flow"])] ?? "Sin indicar"}${
        num(r["pain"]) ? ` · dolor ${num(r["pain"])}/5` : ""
      }${str(r["mood"]) ? ` · ánimo: ${str(r["mood"])}` : ""}${
        str(r["pain_medication"]) ? ` · ${str(r["pain_medication"])}` : ""
      }`,
      initial: "P",
      keywords: `periodo menstruacion regla ${str(r["notes"])}`,
    });
  }

  for (const r of data.pictograms ?? []) {
    entries.push({
      id: `picto-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "pictogram_logs",
      row: r,
      kind: "PICTOGRAM",
      at: str(r["timestamp"]),
      title: str(r["phrase"]) || str(r["label"]) || "Pictograma",
      subtitle: `Pictograma seleccionado · ${str(r["label"])}`,
      initial: "P",
      keywords: `pictograma comunicación ${str(r["label"])} ${str(r["phrase"])}`,
    });
  }

  for (const r of data.health ?? []) {
    const fever = num(r["fever"]);
    const med = str(r["medication"]);
    entries.push({
      id: `health-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "health_logs",
      row: r,
      kind: "HEALTH",
      at: str(r["timestamp"]),
      title: fever !== null ? `Fiebre ${fever} ºC` : med || "Registro de salud",
      subtitle: [med ? `Medicación: ${med}` : "", str(r["notes"])].filter(Boolean).join(" · ") || "Sin detalles",
      initial: "S",
      keywords: `salud fiebre temperatura medicacion ${med} ${str(r["notes"])}`,
    });
  }

  for (const r of data.illness ?? []) {
    const fever = num(r["fever"]);
    const end = str(r["illness_end"]);
    entries.push({
      id: `illness-${str(r["id"])}`,
      rowId: str(r["id"]),
      table: "illness_logs",
      row: r,
      kind: "ILLNESS",
      at: str(r["illness_start"]),
      title: `${str(r["illness"]) || "Enfermedad"}${r["phase"] ? ` · ${PERIOD_PHASE[str(r["phase"])] ?? ""}` : end ? "" : " (en curso)"}`,
      subtitle:
        [
          fever !== null ? `Fiebre ${fever} ºC` : "",
          str(r["symptoms"]),
          str(r["medication"]) ? `Medicación: ${str(r["medication"])}` : "",
        ]
          .filter(Boolean)
          .join(" · ") || "Sin detalles",
      initial: "E",
      keywords: `enfermedad resfriado gastroenteritis sintomas fiebre ${str(r["illness"])} ${str(r["symptoms"])} ${str(r["medication"])}`,
    });
  }

  return entries
    .filter((e) => e.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}
