import { ALL_KINDS, type LogKind } from "./logs";

export function historyCategories(behaviorOnly = false) {
  const kinds: LogKind[] = behaviorOnly ? ["ABC"] : [...ALL_KINDS];
  const combinedKinds = kinds.filter((kind) => (["PERIOD", "ABC", "SPHINCTER", "ILLNESS"] as LogKind[]).includes(kind));
  return { kinds, combinedKinds };
}