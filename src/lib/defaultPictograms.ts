const BASIC_PICTOGRAMS = [
  { arasaac_id: 32464, label: "Agua", phrase: "Quiero agua" },
  { arasaac_id: 6929, label: "Baño", phrase: "Quiero ir al baño" },
  { arasaac_id: 16643, label: "Descansar", phrase: "Quiero descansar" },
] as const;

/** Unsaved basics are only a fallback after an empty selection is confirmed. */
export function defaultPictograms(savedCount: number, loaded: boolean) {
  return loaded && savedCount === 0 ? BASIC_PICTOGRAMS : [];
}