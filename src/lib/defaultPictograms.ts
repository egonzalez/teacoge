const BASIC_PICTOGRAMS = [
  { symbol_id: 3022, label: "Agua", phrase: "Quiero agua" },
  { symbol_id: 2870, label: "Baño", phrase: "Quiero ir al baño" },
  { symbol_id: 3318, label: "Descansar", phrase: "Quiero descansar" },
] as const;

/** Unsaved basics are only a fallback after an empty selection is confirmed. */
export function defaultPictograms(savedCount: number, loaded: boolean) {
  return loaded && savedCount === 0 ? BASIC_PICTOGRAMS : [];
}
