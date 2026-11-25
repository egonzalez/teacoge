import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import { PictogramImage, arasaacUrl } from "@/components/PictogramImage";
import { speakPictogram as speak } from "@/lib/pictogramSpeech";
import { supabase } from "@/integrations/supabase/client";
import agua from "@/assets/pictograms/agua.png.asset.json";
import comer from "@/assets/pictograms/comer.png.asset.json";
import bano from "@/assets/pictograms/bano.png.asset.json";
import descansar from "@/assets/pictograms/descansar.png.asset.json";
import salir from "@/assets/pictograms/salir.png.asset.json";
import ayuda from "@/assets/pictograms/ayuda.png.asset.json";
import bien from "@/assets/pictograms/bien.png.asset.json";
import triste from "@/assets/pictograms/triste.png.asset.json";
import enfadado from "@/assets/pictograms/enfadado.png.asset.json";
import cansado from "@/assets/pictograms/cansado.png.asset.json";
import dolor from "@/assets/pictograms/dolor.png.asset.json";
import ruido from "@/assets/pictograms/ruido.png.asset.json";
import musica from "@/assets/pictograms/musica.png.asset.json";
import jugar from "@/assets/pictograms/jugar.png.asset.json";
import abrazo from "@/assets/pictograms/abrazo.png.asset.json";
import solo from "@/assets/pictograms/solo.png.asset.json";
import pasear from "@/assets/pictograms/pasear.png.asset.json";
import casa from "@/assets/pictograms/casa.png.asset.json";

type Picto = { id?: string; label: string; phrase: string; arasaac_id: number | null; image: string | null; imagePath?: string | null };

export const CATALOG: Picto[] = [
  { label: "Agua", phrase: "Quiero agua", arasaac_id: 32464, image: agua.url },
  { label: "Comer", phrase: "Quiero comer", arasaac_id: 6456, image: comer.url },
  { label: "Baño", phrase: "Quiero ir al baño", arasaac_id: 6929, image: bano.url },
  { label: "Descansar", phrase: "Quiero descansar", arasaac_id: 16643, image: descansar.url },
  { label: "Salir", phrase: "Quiero salir", arasaac_id: 2806, image: salir.url },
  { label: "Ayuda", phrase: "Necesito ayuda", arasaac_id: 19524, image: ayuda.url },
  { label: "Bien", phrase: "Estoy bien", arasaac_id: 5397, image: bien.url },
  { label: "Triste", phrase: "Estoy triste", arasaac_id: 35545, image: triste.url },
  { label: "Enfadado", phrase: "Estoy enfadado", arasaac_id: 35539, image: enfadado.url },
  { label: "Cansado", phrase: "Estoy cansado", arasaac_id: 35537, image: cansado.url },
  { label: "Dolor", phrase: "Me duele", arasaac_id: 2367, image: dolor.url },
  { label: "Ruido", phrase: "Hay mucho ruido", arasaac_id: 37857, image: ruido.url },
  { label: "Música", phrase: "Quiero música", arasaac_id: 24791, image: musica.url },
  { label: "Jugar", phrase: "Quiero jugar", arasaac_id: 23392, image: jugar.url },
  { label: "Abrazo", phrase: "Quiero un abrazo", arasaac_id: 4550, image: abrazo.url },
  { label: "Estar solo", phrase: "Quiero estar solo", arasaac_id: 39247, image: solo.url },
  { label: "Pasear", phrase: "Quiero pasear", arasaac_id: 29951, image: pasear.url },
  { label: "Casa", phrase: "Quiero ir a casa", arasaac_id: 6964, image: casa.url },
];

const ESSENTIAL_IDS = new Set([32464, 6929, 16643, 2367]);

export function PictogramsDialog({
  patientId,
  patientName,
  canWrite = true,
  onClose,
}: {
  patientId: string;
  patientName: string;
  canWrite?: boolean;
  onClose: () => void;
}) {
  const [phrase, setPhrase] = useState("");
  const [editing, setEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(32464);
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const custom = useQuery({
    queryKey: ["patient-pictograms", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patient_pictograms")
        .select("id, label, phrase, arasaac_id, image_path, position")
        .eq("patient_id", patientId)
        .order("position");
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const items: Picto[] = custom.data?.length
    ? custom.data.map((row) => {
        const catalog = row.arasaac_id ? CATALOG.find((p) => p.arasaac_id === row.arasaac_id) : undefined;
        return {
          id: row.id,
          label: row.label,
          phrase: row.phrase,
          arasaac_id: row.arasaac_id,
          image: row.image_path ? null : (catalog?.image ?? arasaacUrl(row.arasaac_id)),
          imagePath: row.image_path,
        };
      })
    : CATALOG.filter((p) => p.arasaac_id !== null && ESSENTIAL_IDS.has(p.arasaac_id));

  const choose = async (item: Picto) => {
    setPhrase(item.phrase);
    speak(item.phrase);
    if (!canWrite) return;
    const { error } = await supabase.from("pictogram_logs").insert({
      patient_id: patientId,
      label: item.label,
      phrase: item.phrase,
      arasaac_id: item.arasaac_id,
    });
    if (error) toast.error("No se pudo guardar la selección en el historial");
    else {
      void queryClient.invalidateQueries({ queryKey: ["logs", patientId] });
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    }
  };

  const add = async () => {
    const chosen = CATALOG.find((p) => p.arasaac_id === selectedId);
    if (!chosen) return undefined;
    setBusy(true);
    const { error } = await supabase.from("patient_pictograms").insert({
      patient_id: patientId,
      label: label.trim() || chosen.label,
      phrase: message.trim() || chosen.phrase,
      arasaac_id: chosen.arasaac_id,
      position: items.length,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return undefined;
    }
    setLabel("");
    setMessage("");
    await queryClient.invalidateQueries({ queryKey: ["patient-pictograms", patientId] });
  };

  const remove = async (item: Picto) => {
    if (!item.id) return undefined;
    const { error } = await supabase.from("patient_pictograms").delete().eq("id", item.id);
    if (error) {
      toast.error(error.message);
      return undefined;
    }
    await queryClient.invalidateQueries({ queryKey: ["patient-pictograms", patientId] });
  };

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
            {canWrite && <button
              type="button"
              onClick={() => setEditing((value) => !value)}
              aria-label="Modificar pictogramas"
              className="grid size-9 shrink-0 place-items-center rounded-2xl bg-cream"
            >
              {editing ? <Save className="size-4" /> : <Pencil className="size-4" />}
            </button>}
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

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {items.map((item) => (
                    <div key={item.id ?? `default-${item.arasaac_id}`} className="relative">
                    <button
                      type="button"
                      onClick={() => void choose(item)}
                       className="grid h-32 w-full place-items-center gap-1 rounded-2xl bg-canvas px-2 py-2 text-center"
                    >
                      {item.imagePath ? (
                        <PictogramImage imagePath={item.imagePath} className="h-20 w-24 object-contain" />
                      ) : (
                        <img src={item.image ?? agua.url} alt="" className="h-20 w-24 object-contain" />
                      )}
                      <span className="text-[13px] font-bold leading-tight">{item.label}</span>
                    </button>
                    {editing && item.id && <button type="button" onClick={() => void remove(item)} aria-label={`Quitar ${item.label}`} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-berry text-coral-ink"><Trash2 className="size-3.5" /></button>}
                    </div>
                  ))}
          </div>

          {editing && (
            <div className="mt-3 grid gap-2 rounded-2xl bg-canvas p-3">
              <select value={selectedId} onChange={(e) => setSelectedId(Number(e.target.value))} className="rounded-xl bg-cream px-3 py-2.5 text-[14px] font-bold">
                {CATALOG.map((item) => <option key={item.arasaac_id} value={item.arasaac_id ?? ""}>{item.label}</option>)}
              </select>
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nombre personalizado (opcional)" className="rounded-xl bg-cream px-3 py-2.5 text-[14px] font-semibold outline-none" />
              <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Frase que dirá (opcional)" className="rounded-xl bg-cream px-3 py-2.5 text-[14px] font-semibold outline-none" />
              <button type="button" disabled={busy} onClick={() => void add()} className="flex items-center justify-center gap-2 rounded-xl bg-coral py-3 text-[14px] font-bold text-coral-ink disabled:opacity-60">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Añadir pictograma
              </button>
            </div>
          )}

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
