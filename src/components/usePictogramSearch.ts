import { useCallback, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";

import { loadMulberry } from "@/lib/mulberry";
import { normalizeTerm, searchSymbols, type MulberrySymbol } from "@/lib/mulberrySearch";
import { translatePictogramTerm } from "@/lib/pictogramTranslate.functions";

const translations = new Map<string, string[]>();

/**
 * Búsqueda de pictogramas compartida por tablero, secuencias e historias:
 * muestra enseguida lo que coincide en español y después añade lo que solo
 * se encuentra traduciendo la búsqueda al inglés (nombres originales de Mulberry).
 */
export function usePictogramSearch(limit = 60) {
  const translate = useServerFn(translatePictogramTerm);
  const request = useRef(0);
  const [results, setResults] = useState<MulberrySymbol[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [failed, setFailed] = useState(false);

  const reset = useCallback(() => {
    request.current++;
    setResults([]);
    setSearching(false);
    setSearched(false);
    setFailed(false);
  }, []);

  const search = useCallback(async (value: string) => {
    const term = value.trim();
    if (!term) return;
    const id = ++request.current;
    setSearching(true);
    setSearched(false);
    setFailed(false);
    setResults([]);
    try {
      const index = await loadMulberry();
      if (id !== request.current) return;
      setResults(searchSymbols(index, term, limit));
      const key = normalizeTerm(term);
      let english = translations.get(key);
      if (!english && key.length >= 2) {
        const res = await translate({ data: { term: term.slice(0, 80) } }).catch(() => null);
        if (res?.ok) translations.set(key, res.terms);
        english = res?.ok ? res.terms : [];
      }
      if (id !== request.current) return;
      if (english && english.length > 0) setResults(searchSymbols(index, term, limit, english));
      setSearched(true);
    } catch {
      if (id === request.current) setFailed(true);
    } finally {
      if (id === request.current) setSearching(false);
    }
  }, [limit, translate]);

  return { results, searching, searched, failed, search, reset };
}
