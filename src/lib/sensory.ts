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

export function sensoryLabel(area: string) {
  return SENSORY_AREAS.find((a) => a.key === area)?.label ?? area;
}
