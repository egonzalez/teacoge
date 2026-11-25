// Referencia global: en Chrome/Android el recolector de basura puede cortar
// una locución si nadie la retiene.
let current: SpeechSynthesisUtterance | null = null;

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
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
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
    utterance.onend = () => {
      if (current === utterance) current = null;
    };
    synth.resume?.();
    synth.speak(utterance);
  } catch {
    /* El dispositivo puede no tener voz. */
  }
}
