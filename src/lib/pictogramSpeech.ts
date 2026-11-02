export function speakPictogram(text: string, previousRate = 0.95) {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-ES";
    utterance.rate = previousRate / 1.5;
    window.speechSynthesis.speak(utterance);
  } catch {
    /* El dispositivo puede no tener voz. */
  }
}