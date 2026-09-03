import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Smile, Moon, Frown, CloudRain, Hand, Volume2, Wind, X } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/tea")({
  head: () => ({
    meta: [
      { title: "Mi día · Panel TEA de lectura fácil" },
      {
        name: "description",
        content:
          "Panel accesible de lectura fácil: mi rutina de hoy, cómo me siento y botones de apoyo rápido con pantalla de calma.",
      },
      { property: "og:title", content: "Mi día · Panel TEA de lectura fácil" },
      {
        property: "og:description",
        content: "Rutina visual, caritas de ánimo y apoyos rápidos con alto contraste.",
      },
    ],
  }),
  component: TeaPage,
});

const MOODS = [
  { key: "Tranquilo", Icon: Smile, ring: "border-mint", tile: "bg-mint/20 text-mint" },
  { key: "Cansado", Icon: Moon, ring: "border-butter", tile: "bg-butter/25 text-butter-ink" },
  { key: "Molesto", Icon: Frown, ring: "border-berry", tile: "bg-berry/20 text-berry" },
  { key: "Agobiado", Icon: CloudRain, ring: "border-coral", tile: "bg-coral/20 text-coral" },
];

const ROUTINE = [
  { step: 1, label: "Despertar y vestirme", tone: "bg-mint/15", chip: "bg-mint" },
  { step: 2, label: "Desayunar", tone: "bg-butter/20", chip: "bg-butter" },
  { step: 3, label: "Ir a la escuela", tone: "bg-sky/15", chip: "bg-sky" },
  { step: 4, label: "Comer en casa", tone: "bg-coral/15", chip: "bg-coral" },
  { step: 5, label: "Jugar un rato", tone: "bg-berry/15", chip: "bg-berry" },
  { step: 6, label: "Cenar y dormir", tone: "bg-sky/15", chip: "bg-sky" },
];

function TeaPage() {
  const [calm, setCalm] = useState(false);
  const [mood, setMood] = useState<string | null>(null);

  return (
    <AppShell contrast>
      {({ patient }) => {
        const log = async (fields: { mood?: string; support_request?: string }) => {
          const { error } = await supabase
            .from("wellbeing_logs")
            .insert({ patient_id: patient.id, ...fields });
          if (error) toast.error(error.message);
          else toast.success("Aviso enviado a tu familia");
        };

        return (
          <>
            <p className="text-xs font-bold tracking-[0.2em] text-mint uppercase">
              Panel TEA · Lectura fácil
            </p>
            <h1 className="mt-1 text-3xl">Hola, {patient.first_name}</h1>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <section className="card-note p-4">
                <h2 className="text-xl">Mi rutina de hoy</h2>
                <div className="mt-4 space-y-3">
                  {ROUTINE.map((r) => (
                    <div key={r.step} className={`flex items-center gap-3 rounded-xl p-3 ${r.tone}`}>
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-lg font-display text-lg font-semibold text-cream ${r.chip}`}
                      >
                        {r.step}
                      </span>
                      <p className="text-lg font-bold">{r.label}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card-note p-4">
                <h2 className="text-xl">¿Cómo te sientes?</h2>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {MOODS.map((m) => (
                    <button
                      key={m.key}
                      onClick={() => {
                        setMood(m.key);
                        log({ mood: m.key });
                      }}
                      className={`flex flex-col items-center gap-2 rounded-2xl bg-cream p-4 ${
                        mood === m.key ? `border-4 ${m.ring}` : "border-2 border-ink/15"
                      }`}
                    >
                      <span className={`grid size-16 place-items-center rounded-full ${m.tile}`}>
                        <m.Icon className="size-8" />
                      </span>
                      <span className="text-base font-bold">{m.key}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid gap-2.5">
                  <button
                    onClick={() => log({ support_request: "Pide un descanso" })}
                    className="flex items-center justify-center gap-3 rounded-2xl bg-sky py-4 text-lg font-bold text-cream"
                  >
                    <Hand className="size-6" /> Pedir un descanso
                  </button>
                  <button
                    onClick={() => log({ support_request: "Hay mucho ruido" })}
                    className="flex items-center justify-center gap-3 rounded-2xl bg-berry py-4 text-lg font-bold text-cream"
                  >
                    <Volume2 className="size-6" /> Mucho ruido
                  </button>
                  <button
                    onClick={() => setCalm(true)}
                    className="flex items-center justify-center gap-3 rounded-2xl bg-mint py-4 text-lg font-bold text-cream"
                  >
                    <Wind className="size-6" /> Pantalla de calma
                  </button>
                </div>
              </section>
            </div>

            {calm && (
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-sky/95 px-6">
                <div className="animate-breathe grid size-56 place-items-center rounded-full bg-cream/30">
                  <div className="grid size-40 place-items-center rounded-full bg-cream/60">
                    <span className="font-display text-2xl font-semibold text-cream">Respira</span>
                  </div>
                </div>
                <p className="max-w-xs text-center text-xl font-bold text-cream">
                  Toma aire despacio… y suéltalo despacio.
                </p>
                <button
                  onClick={() => setCalm(false)}
                  className="flex items-center gap-2 rounded-2xl bg-cream px-6 py-4 text-lg font-bold text-ink"
                >
                  <X className="size-5" /> Ya estoy mejor
                </button>
              </div>
            )}
          </>
        );
      }}
    </AppShell>
  );
}
