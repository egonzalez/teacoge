import { afterEach, describe, expect, it, vi } from "vitest";
import { speakPictogram } from "./pictogramSpeech";

afterEach(() => vi.unstubAllGlobals());

describe("velocidad de voz de pictogramas", () => {
  it("reproduce pictogramas y apoyos 1,5 veces más lento, en español", () => {
    const speak = vi.fn();
    vi.stubGlobal("window", { speechSynthesis: { cancel: vi.fn(), speak } });
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      lang = "";
      rate = 1;
      constructor(public text: string) {}
    });

    speakPictogram("Quiero agua");
    speakPictogram("Lavarse las manos", 0.9);

    expect(speak.mock.calls[0]?.[0].rate).toBeCloseTo(0.6333333333);
    expect(speak.mock.calls[1]?.[0].rate).toBeCloseTo(0.6);
    expect(speak.mock.calls[0]?.[0].lang).toBe("es-ES");
  });
});