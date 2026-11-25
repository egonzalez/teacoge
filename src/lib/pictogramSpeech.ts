// Referencia global: en Chrome/Android el recolector de basura puede cortar
// una locución si nadie la retiene.
let current: SpeechSynthesisUtterance | null = null;

type Notice = (message: string) => void;
let notify: Notice = () => {};
/** Permite a la interfaz mostrar avisos cuando el móvil no reproduce la voz. */
export function setSpeechNotice(fn: Notice) {
  notify = fn;
}
let warned = false;
function warnOnce(message: string) {
  if (warned) return;
  warned = true;
  notify(message);
}

function spanishVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | undefined {
  const voices = synth.getVoices?.() ?? [];
  return (
    voices.find((v) => v.lang?.toLowerCase().replace("_", "-") === "es-es") ??
    voices.find((v) => v.lang?.toLowerCase().startsWith("es"))
  );
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  // Carga temprana de voces (en Android llegan de forma asíncrona).
  try {
    window.speechSynthesis.getVoices?.();
  } catch {
    /* sin voz */
  }
}

export function speakPictogram(text: string, previousRate = 0.95) {
  try {
    if (typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) {
      warnOnce("Este navegador no tiene voz. Abre TEAcoge en Chrome (Android) o Safari (iPhone), no dentro de otra app.");
      return;
    }
    const synth = window.speechSynthesis;
    // Cancelar solo si hay algo sonando: en Android, cancel() justo antes de
    // speak() a veces se traga la nueva locución.
    if (synth.speaking || synth.pending) synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-ES";
    const voice = spanishVoice(synth);
    if (voice) utterance.voice = voice;
    utterance.rate = previousRate / 1.5;
    utterance.volume = 1;
    current = utterance;
    let started = false;
    utterance.onstart = () => {
      started = true;
    };
    utterance.onend = () => {
      started = true;
      if (current === utterance) current = null;
    };
    utterance.onerror = (e) => {
      if (current === utterance) current = null;
      if (e.error === "not-allowed") {
        warnOnce("El móvil bloqueó la voz. Vuelve a pulsar el pictograma.");
      } else if (e.error !== "interrupted" && e.error !== "canceled") {
        warnOnce("No hay voz en español instalada. Instálala en Ajustes → Texto a voz.");
      }
    };
    window.setTimeout(() => {
      if (started || current !== utterance) return;
      const count = synth.getVoices?.().length ?? 0;
      warnOnce(
        count === 0
          ? "El móvil no tiene voces instaladas. Instala «Servicios de voz de Google» y la voz Español en Ajustes → Texto a voz."
          : "La voz no arrancó. Abre TEAcoge en Chrome, sube el volumen multimedia y vuelve a pulsar.",
      );
    }, 2500);
    synth.resume?.();
    synth.speak(utterance);
  } catch {
    /* El dispositivo puede no tener voz. */
  }
}
