import { patientKinds, type LogKind } from "./logs";

export function historyCategories(behaviorOnly = false) {
  const kinds = patientKinds(undefined, { isTherapist: behaviorOnly });
  const combinedKinds = kinds.filter((kind) => (["PERIOD", "ABC", "SPHINCTER", "ILLNESS"] as LogKind[]).includes(kind));
  return { kinds, combinedKinds };
}