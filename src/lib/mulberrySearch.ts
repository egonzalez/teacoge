/** Búsqueda en español sobre el catálogo Mulberry Symbols (CC BY-SA, © Steve Lee). */
export type MulberryRaw = [id: number, label: string, synonyms: string, asset: string, english?: string];
export type MulberrySymbol = { id: number; label: string; asset: string; nl: string; words: string[]; ns: string[]; synWords: string[]; en: string; enWords: string[]; enTags: string[] };
export type MulberryIndex = { list: MulberrySymbol[]; byId: Map<number, MulberrySymbol> };

const STOP = new Set("el la los las un una unos unas de del al a en con y o mi me te se por para su lo que es muy hay no si esta este estan estoy soy son van voy vamos puedo puede".split(" "));

export function normalizeTerm(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function buildMulberryIndex(raw: MulberryRaw[]): MulberryIndex {
  const list = raw.map(([id, label, synonyms, asset, english = ""]) => {
    const nl = normalizeTerm(label);
    const ns = synonyms.split("|").map(normalizeTerm).filter(Boolean);
    const [name = "", tags = ""] = english.split("|");
    const en = normalizeTerm(name);
    return { id, label, asset, nl, words: nl.split(" "), ns, synWords: ns.flatMap((s) => s.split(" ")), en, enWords: en.split(" ").filter(Boolean), enTags: normalizeTerm(tags).split(" ").filter(Boolean) };
  });
  return { list, byId: new Map(list.map((s) => [s.id, s])) };
}

export function mulberryUrl(symbol: Pick<MulberrySymbol, "id" | "asset">) {
  return `/__l5e/assets-v1/${symbol.asset}/${symbol.id}.svg`;
}

const stem = (w: string) => (w.length > 3 ? w.replace(/(es|s)$/, "").replace(/(ar|er|ir|a|o|e)$/, "") : w);
const same = (a: string, b: string) => a === b || (a.length > 3 && b.length > 3 && stem(a) === stem(b));

function score(s: MulberrySymbol, q: string, tokens: string[]) {
  if (s.nl === q) return 100;
  if (s.ns.includes(q)) return 85;
  if (tokens.length === 0) return 0;
  if (tokens.length === 1) {
    const t = tokens[0] ?? "";
    if (s.nl === t) return 95;
    if (s.ns.includes(t)) return 82;
    if (s.words.length === 1 && same(s.nl, t)) return 90;
    if (s.words.some((w) => same(w, t))) return 70 - Math.min(s.words.length, 10);
    if (s.synWords.some((w) => same(w, t))) return 55;
    if (t.length < 3) return 0;
    if (s.words.some((w) => w.startsWith(t))) return 40;
    if (s.synWords.some((w) => w.startsWith(t))) return 30;
    return t.length >= 4 && s.nl.includes(t) ? 20 : 0;
  }
  if (tokens.every((t) => s.words.some((w) => same(w, t)))) return 78 - Math.min(s.words.length, 10);
  if (tokens.every((t) => s.words.some((w) => same(w, t)) || s.synWords.some((w) => same(w, t)))) return 60;
  // Frases como «coger el cepillo»: basta con que coincida alguna palabra, por debajo de las coincidencias completas.
  const hits = tokens.filter((t) => t.length > 2 && s.words.some((w) => same(w, t))).length;
  if (hits > 0) return 30 + Math.round((20 * hits) / tokens.length) - Math.min(s.words.length, 10);
  return tokens.some((t) => t.length > 2 && s.synWords.some((w) => same(w, t))) ? 15 : 0;
}

function tokensOf(q: string) {
  const all = q.split(" ").filter(Boolean);
  const useful = all.filter((t) => !STOP.has(t));
  return useful.length > 0 ? useful : all;
}

function ranked(index: MulberryIndex, text: string) {
  const q = normalizeTerm(text);
  if (!q) return [];
  const tokens = tokensOf(q);
  return index.list
    .map((s) => ({ s, v: score(s, q, tokens) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v || a.s.nl.length - b.s.nl.length || a.s.id - b.s.id);
}

const EN_STOP = new Set("the a an to of and in on at for with my i is it be".split(" "));
const enStem = (w: string) => (w.length > 3 ? w.replace(/(ing|es|s)$/, "") : w);
const sameEn = (a: string, b: string) =>
  a === b || (a.length > 3 && b.length > 3 && (enStem(a) === enStem(b) || a.startsWith(b) || b.startsWith(a)));

/** Parecido con el nombre original en inglés de Mulberry, para una traducción de lo buscado. */
function scoreEnglish(s: MulberrySymbol, term: string) {
  const q = normalizeTerm(term);
  if (!q || !s.en) return 0;
  if (s.en === q) return 96;
  const all = q.split(" ");
  const useful = all.filter((t) => !EN_STOP.has(t));
  const tokens = useful.length > 0 ? useful : all;
  const hit = (t: string) => s.enWords.some((w) => sameEn(w, t));
  if (tokens.every(hit)) return 76 - Math.min(s.enWords.length, 10);
  if (tokens.some(hit)) return 48 - Math.min(s.enWords.length, 10);
  return tokens.some((t) => s.enTags.some((w) => sameEn(w, t))) ? 25 : 0;
}

/**
 * Símbolos que coinciden con lo tecleado en español, del más al menos parecido.
 * `english` son traducciones al inglés de lo buscado: añaden al final los símbolos
 * que solo se encuentran por su nombre original, sin mover los resultados en español.
 */
export function searchSymbols(index: MulberryIndex, text: string, limit = 60, english: string[] = []) {
  const spanish = ranked(index, text).slice(0, limit).map((x) => x.s);
  if (english.length === 0 || spanish.length >= limit) return spanish;
  const seen = new Set(spanish.map((s) => s.id));
  const extra = index.list
    .filter((s) => !seen.has(s.id))
    .map((s) => ({ s, v: Math.max(0, ...english.map((term) => scoreEnglish(s, term))) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v || a.s.en.length - b.s.en.length || a.s.id - b.s.id)
    .map((x) => x.s);
  return [...spanish, ...extra].slice(0, limit);
}

/** Mejor símbolo para una frase corta (paso de secuencia o frase de historia); null si nada encaja bien. */
export function bestSymbol(index: MulberryIndex, text: string): number | null {
  if (normalizeTerm(text).split(" ").every((t) => STOP.has(t))) return null;
  const whole = ranked(index, text)[0];
  if (whole && whole.v >= 55) return whole.s.id;
  let best: { id: number; v: number } | null = null;
  for (const t of normalizeTerm(text).split(" ")) {
    if (t.length < 3 || STOP.has(t)) continue;
    const top = ranked(index, t)[0];
    if (!top || top.v < 55) continue;
    const strong = top.v >= 82;
    if (!best || (strong && best.v >= 82) || (strong ? true : best.v < 82)) best = { id: top.s.id, v: top.v };
  }
  return best?.id ?? null;
}
