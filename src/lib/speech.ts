/** Transcripción en directo (mientras se graba) usando el reconocimiento del navegador. */

type Listener = (partial: string, final: string) => void;

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: unknown) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export type LiveTranscription = { stop: () => void };

export function startLiveTranscription(onUpdate: Listener): LiveTranscription | null {
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const Ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
    | (new () => RecognitionLike)
    | undefined;
  if (!Ctor) return null;

  let stopped = false;
  let finalText = "";
  const rec = new Ctor();
  rec.lang = "es-ES";
  rec.continuous = true;
  rec.interimResults = true;

  rec.onresult = (event: unknown) => {
    const e = event as {
      resultIndex: number;
      results: { length: number } & Record<
        number,
        { isFinal: boolean } & Record<number, { transcript: string }>
      >;
    };
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const result = e.results[i];
      const chunk = result?.[0]?.transcript ?? "";
      if (result?.isFinal) finalText = `${finalText} ${chunk}`.trim();
      else interim = `${interim} ${chunk}`.trim();
    }
    onUpdate(`${finalText} ${interim}`.trim(), finalText);
  };
  rec.onerror = () => {};
  rec.onend = () => {
    if (!stopped) {
      try {
        rec.start();
      } catch {
        /* el navegador ya está reiniciando */
      }
    }
  };

  try {
    rec.start();
  } catch {
    return null;
  }

  return {
    stop: () => {
      stopped = true;
      try {
        rec.stop();
      } catch {
        rec.abort();
      }
    },
  };
}

const SPANISH_WORDS = [
  "de",
  "la",
  "el",
  "que",
  "en",
  "y",
  "a",
  "con",
  "por",
  "para",
  "se",
  "le",
  "un",
  "una",
  "no",
  "ha",
  "está",
  "esta",
  "hoy",
  "ayer",
  "noche",
  "mañana",
  "tarde",
  "comió",
  "durmió",
  "tomó",
  "hizo",
  "regla",
  "menstruación",
];

/** Devuelve true si el texto parece español. */
export function looksSpanish(value: string) {
  const clean = value.trim();
  if (clean.length < 6) return false;
  // Alfabetos no latinos: seguro que no es español.
  if (/[\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(clean))
    return false;
  const words = clean.toLowerCase().split(/\s+/);
  if (words.some((w) => SPANISH_WORDS.includes(w.replace(/[.,;:!?¿¡]/g, "")))) return true;
  // Acentos o ñ propios del español, o una frase larga en alfabeto latino.
  if (/[áéíóúüñ¿¡]/i.test(clean)) return true;
  return words.filter((w) => w.length > 2).length >= 6;
}

/** Devuelve true si el texto tiene sentido suficiente para guardarlo. */
export function makesSense(value: string) {
  const clean = value.trim();
  const words = clean.split(/\s+/).filter((w) => w.length > 1);
  return clean.length >= 12 && words.length >= 3 && looksSpanish(clean);
}
