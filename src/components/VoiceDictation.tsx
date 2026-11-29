import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startLiveTranscription, type LiveTranscription } from "@/lib/speech";
import { toast } from "sonner";

/** Botón de dictado: escucha en español y entrega el texto al pulsar de nuevo. */
export function VoiceDictation({ label, onText, disabled }: { label: string; onText: (text: string) => void; disabled?: boolean }) {
  const [listening, setListening] = useState(false);
  const [partial, setPartial] = useState("");
  const rec = useRef<LiveTranscription | null>(null);
  const textRef = useRef("");
  useEffect(() => () => rec.current?.stop(), []);
  const toggle = () => {
    if (listening) {
      rec.current?.stop();
      rec.current = null;
      setListening(false);
      const t = textRef.current.trim();
      if (t) onText(t);
      else toast.warning("No se ha oído nada. Prueba otra vez.");
      return;
    }
    textRef.current = "";
    setPartial("");
    const r = startLiveTranscription((p) => { textRef.current = p; setPartial(p); });
    if (!r) { toast.error("Este navegador no permite dictar. Usa Chrome."); return; }
    rec.current = r;
    setListening(true);
  };
  return (
    <div className="grid gap-1">
      <Button type="button" variant={listening ? "default" : "outline"} disabled={disabled} onClick={toggle} aria-pressed={listening}>
        {listening ? <><Square className="size-4" /> Terminar de hablar</> : <><Mic className="size-4" /> {label}</>}
      </Button>
      {listening && <p className="text-[13px] text-ink-soft" aria-live="polite">{partial || "Escuchando…"}</p>}
    </div>
  );
}
