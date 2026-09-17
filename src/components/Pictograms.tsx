import { useState } from "react";
import { X } from "lucide-react";

import { ModalPortal } from "@/components/ModalPortal";

type Picto = { label: string; emoji: string; say: string };

const GROUPS: { title: string; items: Picto[] }[] = [
  {
    title: "Necesito",
    items: [
      { label: "Agua", emoji: "💧", say: "Quiero agua" },
      { label: "Comer", emoji: "🍎", say: "Quiero comer" },
      { label: "Baño", emoji: "🚻", say: "Quiero ir al baño" },
      { label: "Descansar", emoji: "🛏️", say: "Quiero descansar" },
      { label: "Salir", emoji: "🚪", say: "Quiero salir" },
      { label: "Ayuda", emoji: "🙋", say: "Necesito ayuda" },
    ],
  },
  {
    title: "Me siento",
    items: [
      { label: "Bien", emoji: "🙂", say: "Estoy bien" },
      { label: "Triste", emoji: "😢", say: "Estoy triste" },
      { label: "Enfadado", emoji: "😠", say: "Estoy enfadado" },
      { label: "Cansado", emoji: "😴", say: "Estoy cansado" },
      { label: "Me duele", emoji: "🤕", say: "Me duele" },
      { label: "Mucho ruido", emoji: "🔊", say: "Hay mucho ruido" },
    ],
  },
  {
    title: "Quiero",
    items: [
      { label: "Música", emoji: "🎵", say: "Quiero música" },
      { label: "Jugar", emoji: "🧩", say: "Quiero jugar" },
      { label: "Abrazo", emoji: "🤗", say: "Quiero un abrazo" },
      { label: "Estar solo", emoji: "🧘", say: "Quiero estar solo" },
      { label: "Pasear", emoji: "🚶", say: "Quiero pasear" },
      { label: "Casa", emoji: "🏠", say: "Quiero ir a casa" },
    ],
  },
];

function speak(text: string) {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "es-ES";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  } catch {
    /* el dispositivo puede no tener voz */
  }
}

export function PictogramsDialog({
  patientName,
  onClose,
}: {
  patientName: string;
  onClose: () => void;
}) {
  const [phrase, setPhrase] = useState("");

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[115] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
        <div className="card-note modal-panel w-full max-w-lg p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-xl leading-tight">Pictogramas</h2>
              <p className="text-[13px] text-ink-soft">
                {patientName} puede tocar una imagen para decir lo que necesita.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
            >
              <X className="size-4" />
            </button>
          </div>

          <p
            aria-live="polite"
            className="mt-3 min-h-12 rounded-2xl bg-canvas p-3 text-[16px] font-bold"
          >
            {phrase || "Toca una imagen"}
          </p>

          <div className="mt-3 grid gap-3">
            {GROUPS.map((g) => (
              <div key={g.title}>
                <p className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  {g.title}
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {g.items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setPhrase(item.say);
                        speak(item.say);
                      }}
                      className="grid gap-1 rounded-2xl bg-canvas px-2 py-3 text-center"
                    >
                      <span aria-hidden className="text-3xl leading-none">
                        {item.emoji}
                      </span>
                      <span className="text-[13px] font-bold leading-tight">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {phrase && (
            <button
              type="button"
              onClick={() => speak(phrase)}
              className="mt-3 w-full rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink"
            >
              Repetir en voz alta
            </button>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
