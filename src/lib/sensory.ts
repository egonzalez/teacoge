export const SENSORY_AREAS = [
  { key: "FOOD", label: "Alimentación" },
  { key: "LIGHT", label: "Luz" },
  { key: "NOISE", label: "Ruido" },
  { key: "TEMPERATURE", label: "Calor / frío" },
  { key: "TOUCH", label: "Tacto y texturas" },
  { key: "CLOTHES", label: "Ropa y etiquetas" },
  { key: "SMELL", label: "Olores" },
  { key: "MOVEMENT", label: "Movimiento y equilibrio" },
  { key: "CROWDS", label: "Multitudes" },
  { key: "PAIN", label: "Dolor" },
  { key: "WAITING", label: "Esperas" },
  { key: "BEING_TOUCHED", label: "Que le toquen" },
  { key: "STRONG_PRESSURE", label: "Presión fuerte" },
] as const;

export const BEHAVIORS = [
  { key: "MOUTHING", label: "Chupar o morder objetos", hint: "Mouthing; si ingiere objetos no comestibles: pica" },
  { key: "TEXTURE_SEEKING", label: "Frotar texturas / buscar tacto", hint: "Búsqueda sensorial táctil" },
  {
    key: "DEEP_PRESSURE",
    label: "Buscar presión profunda (abrazos fuertes, envolverse)",
    hint: "Búsqueda propioceptiva",
  },
  { key: "HAND_FLAPPING", label: "Aleteo de manos", hint: "Estereotipia motora" },
  {
    key: "ROCKING",
    label: "Balanceo del cuerpo",
    hint: "Trastorno de movimiento rítmico; nocturno con golpes de cabeza: jactatio capitis nocturna",
  },
  { key: "SPINNING", label: "Girar sobre sí mismo", hint: "Estereotipia rotatoria" },
  { key: "TOE_WALKING", label: "Andar de puntillas", hint: "Equinismo idiopático" },
  {
    key: "SELF_INJURY",
    label: "Golpearse o autolesionarse",
    hint: "Conducta autolesiva estereotipada (SIB)",
  },
  {
    key: "VISUAL_STIM",
    label: "Mover dedos ante los ojos / mirar de reojo",
    hint: "Autoestimulación visual",
  },
  { key: "LINING_UP", label: "Alinear objetos", hint: "Insistencia en la invariancia" },
  { key: "ECHOLALIA", label: "Repetir palabras o frases oídas", hint: "Ecolalia" },
  { key: "PALILALIA", label: "Repetir las propias palabras", hint: "Palilalia" },
  { key: "HUMMING", label: "Tararear o repetir sonidos", hint: "Vocalización estereotipada" },
  { key: "COVERING_EARS", label: "Taparse los oídos", hint: "Relacionado con hiperacusia" },
] as const;

export type SensoryDifficulty = { area: string; notes: string };

export function parseSensory(value: unknown): SensoryDifficulty[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === "object")
    .map((v) => ({
      area: typeof v["area"] === "string" ? v["area"] : "",
      notes: typeof v["notes"] === "string" ? v["notes"] : "",
    }))
    .filter((v) => v.area);
}

export const parseBehaviors = parseSensory;

export function behaviorLabel(key: string) {
  return BEHAVIORS.find((b) => b.key === key)?.label ?? key;
}


export function sensoryLabel(area: string) {
  return SENSORY_AREAS.find((a) => a.key === area)?.label ?? area;
}
