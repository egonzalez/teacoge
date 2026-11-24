import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mic, Square, X, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { processVoice, transcribeAudio } from "@/lib/voice.functions";
import { currentPosition, type Coords } from "@/lib/geo";
import { startVoiceRecorder, type VoiceRecorder } from "@/lib/audio";
import {
  looksSpanish,
  makesSense,
  startLiveTranscription,
  type LiveTranscription,
} from "@/lib/speech";

type Phase = "idle" | "recording" | "transcribing" | "review" | "saving";

function toBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("No se pudo leer el audio"));
    reader.readAsDataURL(blob);
  });
}

export function MicFab({
  patientId,
  patients = [],
  onPatientResolved,
  schoolMode = false,
}: {
  patientId: string;
  patients?: { id: string; first_name: string }[];
  onPatientResolved?: (id: string) => void;
  schoolMode?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [target, setTarget] = useState(patientId);

  useEffect(() => {
    setTarget(patientId);
  }, [patientId]);
  const [text, setText] = useState("");
  const recorder = useRef<VoiceRecorder | null>(null);
  const live = useRef<LiveTranscription | null>(null);
  const [liveText, setLiveText] = useState("");
  const [seconds, setSeconds] = useState(0);
  const queryClient = useQueryClient();
  const transcribe = useServerFn(transcribeAudio);
  const process = useServerFn(processVoice);

  useEffect(() => {
    if (phase !== "recording") return;
    setSeconds(0);
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const stopLive = () => {
    live.current?.stop();
    live.current = null;
  };

  const start = async () => {
    try {
      recorder.current = await startVoiceRecorder();
      setText("");
      setLiveText("");
      live.current = startLiveTranscription((partial) => setLiveText(partial));
      setPhase("recording");
    } catch {
      toast.error("No se pudo acceder al micrófono. Puedes escribir el registro.");
      setPhase("review");
    }
  };

  const stopAndTranscribe = async () => {
    const rec = recorder.current;
    recorder.current = null;
    stopLive();
    if (!rec) return;
    setPhase("transcribing");
    try {
      const blob = await rec.stop();
      if (blob.size < 8000) {
        toast.error("La grabación fue demasiado corta. Puedes escribir el registro.");
        setText(liveText);
        setPhase("review");
        return;
      }
      const audioBase64 = await toBase64(blob);
      const res = await transcribe({ data: { audioBase64, mimeType: "audio/wav" } });
      const best = looksSpanish(res.transcription) ? res.transcription : liveText || res.transcription;
      setText(best);
      if (!makesSense(best))
        toast.error("No se ha entendido bien. Revisa el texto en español antes de guardar.");
      setPhase("review");
    } catch (err) {
      if (makesSense(liveText)) {
        setText(liveText);
        toast.message("Usamos el texto captado mientras hablabas. Revísalo antes de guardar.");
      } else {
        toast.error(err instanceof Error ? err.message : "Error al transcribir");
      }
      setPhase("review");
    }
  };

  const cancel = () => {
    recorder.current?.cancel();
    recorder.current = null;
    stopLive();
    setPhase("idle");
  };

  const save = async () => {
    if (!makesSense(text)) {
      toast.error("El texto no tiene sentido todavía. Escríbelo en español con más detalle.");
      return;
    }
    setPhase("saving");
    try {
      const coords: Coords | null = await currentPosition();
      const res = await process({
        data: {
          patientId: target,
          transcription: text.trim(),
          patients: patients.map((p) => ({ id: p.id, name: p.first_name })),
          coords,
          schoolMode,
        },
      });
      if (res.patientId !== target) onPatientResolved?.(res.patientId);
      queryClient.invalidateQueries({ queryKey: ["logs", res.patientId] });
      toast.success(res.patientName ? `${res.patientName}: ${res.summary}` : res.summary, {
        description: res.created.length ? res.created.join(" · ") : undefined,
      });
      setPhase("idle");
      setText("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
      setPhase("review");
    }
  };

  const open = phase !== "idle";

  return (
    <>
      <button
        onClick={() => (phase === "idle" ? start() : undefined)}
        aria-label="Registrar por voz"
        title="Registrar por voz"
        className="animate-soft-pulse fixed bottom-5 left-1/2 z-40 grid size-20 -translate-x-1/2 place-items-center rounded-full bg-mic text-ink shadow-lg short:bottom-4 short:left-auto short:right-4 short:size-14 short:translate-x-0"
      >
        <Mic className="size-9 short:size-6" strokeWidth={2.5} />
      </button>


      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-canvas/80 px-4 pb-4 sm:items-center sm:pb-0">
          <div className="card-note modal-panel w-full max-w-md p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">Registro por voz</h2>
              <button
                onClick={cancel}
                aria-label="Cerrar"
                className="grid size-9 place-items-center rounded-2xl bg-canvas"
              >
                <X className="size-4" />
              </button>
            </div>

            {phase === "recording" && (
              <div className="mt-5 grid place-items-center gap-4">
                <div className="animate-breathe grid size-28 place-items-center rounded-full bg-mic/20">
                  <Mic className="size-10 text-mic" />
                </div>
                <p className="text-[14px] text-ink-soft">Cuéntame cómo va el día…</p>
                <p className="text-[13px] font-bold tabular-nums text-mic">
                  {String(Math.floor(seconds / 60)).padStart(2, "0")}:
                  {String(seconds % 60).padStart(2, "0")}
                </p>
                <div
                  aria-live="polite"
                  className="w-full rounded-2xl bg-canvas p-3 text-[15px] font-semibold"
                >
                  {liveText ? (
                    liveText
                  ) : (
                    <span className="font-normal text-ink-soft">
                      Aquí verás lo que vas diciendo…
                    </span>
                  )}
                </div>
                {liveText && !looksSpanish(liveText) && (
                  <p className="text-[13px] font-bold text-berry">
                    No se está entendiendo en español. Habla más despacio y cerca del micrófono.
                  </p>
                )}
                <button
                  onClick={stopAndTranscribe}
                  className="flex items-center gap-2 rounded-2xl bg-berry px-5 py-3 text-[15px] font-bold text-ink"
                >
                  <Square className="size-4" /> Terminar
                </button>
              </div>
            )}

            {phase === "transcribing" && (
              <div className="mt-6 flex items-center gap-3 text-[15px] font-bold">
                <Loader2 className="size-5 animate-spin text-mic" /> Transcribiendo…
              </div>
            )}

            {(phase === "review" || phase === "saving") && (
              <div className="mt-4 grid gap-3">
                <p className="text-[13px] text-ink-soft">
                  Revisa o escribe el registro. La IA lo clasificará solo. Si dices el nombre de la
                  persona, se guardará en su ficha.
                </p>
                {patients.length > 1 && (
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Persona
                    </span>
                    <select
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                      className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                    >
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.first_name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={5}
                  placeholder="Mateo hizo caca en el orinal a las 10 y tuvo una rabieta por el ruido…"
                  className="rounded-2xl bg-canvas p-3 text-[15px] font-semibold outline-none"
                />
                {text.trim().length > 0 && !makesSense(text) && (
                  <p className="text-[13px] font-bold text-berry">
                    El texto aún no tiene sentido en español. Corrígelo para poder guardarlo.
                  </p>
                )}
                <button
                  onClick={save}
                  disabled={phase === "saving" || !makesSense(text)}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
                >
                  {phase === "saving" ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                  {phase === "saving" ? "Guardando…" : "Guardar registro"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
