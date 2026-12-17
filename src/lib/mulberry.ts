import { buildMulberryIndex, type MulberryIndex, type MulberryRaw } from "./mulberrySearch";

let cache: Promise<MulberryIndex> | null = null;

/** Carga una sola vez el catálogo Mulberry (solo en el navegador). */
export function loadMulberry(): Promise<MulberryIndex> {
  cache ??= fetch("/mulberry/index.json")
    .then((r) => {
      if (!r.ok) throw new Error("No se pudo cargar el catálogo de pictogramas");
      return r.json() as Promise<{ symbols: MulberryRaw[] }>;
    })
    .then((data) => buildMulberryIndex(data.symbols))
    .catch((e: unknown) => {
      cache = null;
      throw e;
    });
  return cache;
}
