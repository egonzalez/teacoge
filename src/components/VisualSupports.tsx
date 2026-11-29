import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
  BookOpen,
  Check,
  Grid2x2,
  ImagePlus,
  ListOrdered,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PictogramBoard } from "@/components/PictogramBoard";
import { SortableSupportItem } from "@/components/SortableSupportItem";
import { PictogramImage, arasaacUrl, uploadPictogramImage } from "@/components/PictogramImage";
import { timerCells, timerAngles, TIMER_PRESET_SECONDS } from "@/lib/timerCells";
import { speakPictogram } from "@/lib/pictogramSpeech";
import { supabase } from "@/integrations/supabase/client";

import { ModalPortal } from "@/components/ModalPortal";
import { VoiceDictation } from "@/components/VoiceDictation";
import { useServerFn } from "@tanstack/react-start";
import { draftSupportFromVoice } from "@/lib/supportsVoice.functions";

type Step = { text: string; arasaac_id: number | null; image_path?: string | null };
type Support = {
  id: string;
  patient_id: string;
  kind: "SEQUENCE" | "STORY";
  title: string;
  steps: Step[];
};
export type SupportTab = "SEQUENCE" | "STORY" | "TIMER" | "PICTOGRAMS";

async function findPicto(text: string): Promise<number | null> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  for (const w of [text.trim(), ...words]) {
    try {
      const r = await fetch(
        `https://api.arasaac.org/v1/pictograms/es/bestsearch/${encodeURIComponent(w)}`,
      );
      if (!r.ok) continue;
      const data = (await r.json()) as { _id: number }[];
      if (data[0]?._id) return data[0]._id;
    } catch {
      /* sin conexión */
    }
  }
  return null;
}

function speak(text: string) {
  speakPictogram(text, 0.9);
}

const TEMPLATES: Record<"SEQUENCE" | "STORY", { title: string; steps: string[] }[]> = {
  SEQUENCE: [
    { title: "Lavarse los dientes", steps: ["Coger el cepillo", "Poner pasta", "Cepillar los dientes", "Enjuagar la boca", "Guardar el cepillo"] },
    { title: "Ir al baño", steps: ["Bajar el pantalón", "Sentarse en el váter", "Limpiarse con papel", "Tirar de la cadena", "Lavarse las manos"] },
    { title: "Prepararse para el colegio", steps: ["Vestirse", "Desayunar", "Lavarse los dientes", "Coger la mochila", "Ir al colegio"] },
  ],
  STORY: [
    { title: "Voy al médico", steps: ["Hoy voy al médico.", "Espero en la sala de espera.", "El médico me mira y me escucha.", "Puede que me toque un poco. Está bien.", "Cuando termine, vuelvo a casa."] },
    { title: "Corte de pelo", steps: ["Hoy voy a la peluquería.", "Me siento en una silla.", "Las tijeras hacen ruido. No duelen.", "Puedo pedir un descanso.", "Al terminar tengo el pelo bonito."] },
    { title: "Un cambio de planes", steps: ["A veces los planes cambian.", "Puedo sentirme nervioso.", "Respiro despacio.", "Un adulto me explica el nuevo plan.", "Todo va a ir bien."] },
  ],
};

export function Supports({
  patientId,
  patientName,
  canWrite,
}: {
  patientId: string;
  patientName: string;
  canWrite: boolean;
}) {
  const [tab, setTab] = useState<SupportTab>("SEQUENCE");
  const tabs: { id: SupportTab; label: string; icon: typeof Timer }[] = [
    { id: "PICTOGRAMS", label: "Pictogramas", icon: Grid2x2 },
    { id: "TIMER", label: "Temporizador", icon: Timer },
    { id: "SEQUENCE", label: "Secuencias", icon: ListOrdered },
    { id: "STORY", label: "Historias sociales", icon: BookOpen },
  ];
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Apoyos visuales</h1>
        <p className="text-[13px] text-ink-soft">Para {patientName}. Se sincronizan con toda la familia.</p>
      </div>
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-cream p-1">
        {tabs.map((t) => (
          <Button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            variant="ghost"
            aria-pressed={tab === t.id}
            className={`flex h-auto min-h-10 min-w-0 w-full items-center justify-start gap-1.5 whitespace-normal rounded-xl px-2 py-2.5 text-[14px] font-bold leading-tight transition ${
              tab === t.id ? "bg-card shadow-sm" : "text-ink-soft"
            }`}
          >
            <t.icon className="size-4 shrink-0" />
            <span className="min-w-0 text-left">{t.label}</span>
          </Button>
        ))}
      </div>
      {tab === "PICTOGRAMS" ? (
        <PictogramBoard key={patientId} patientId={patientId} patientName={patientName} canWrite={canWrite} embedded />
      ) : tab === "TIMER" ? (
        <VisualTimer />
      ) : (
        <SupportList key={tab} kind={tab} patientId={patientId} canWrite={canWrite} />
      )}
    </div>
  );
}

function useSupports(patientId: string) {
  return useQuery({
    queryKey: ["visual-supports", patientId],
    queryFn: async (): Promise<Support[]> => {
      const { data, error } = await supabase
        .from("visual_supports")
        .select("id, patient_id, kind, title, steps")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Support[];
    },
  });
}

function SupportList({
  kind,
  patientId,
  canWrite,
}: {
  kind: "SEQUENCE" | "STORY";
  patientId: string;
  canWrite: boolean;
}) {
  const qc = useQueryClient();
  const q = useSupports(patientId);
  const [open, setOpen] = useState<Support | null>(null);
  const [editing, setEditing] = useState<{ id?: string; title: string; steps: Step[] } | null>(null);
  const items = (q.data ?? []).filter((s) => s.kind === kind);
  const refresh = () => qc.invalidateQueries({ queryKey: ["visual-supports", patientId] });

  const remove = async (s: Support) => {
    if (!confirm(`¿Borrar "${s.title}"?`)) return;
    const { error } = await supabase.from("visual_supports").delete().eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Borrado");
    void refresh();
  };

  const fromTemplate = async (t: { title: string; steps: string[] }) => {
    const steps = await Promise.all(
      t.steps.map(async (text) => ({ text, arasaac_id: await findPicto(text) })),
    );
    setEditing({ title: t.title, steps });
  };

  const draft = useServerFn(draftSupportFromVoice);
  const [drafting, setDrafting] = useState(false);
  const fromVoice = async (transcription: string) => {
    setDrafting(true);
    try {
      const r = await draft({ data: { kind, transcription } });
      if (!r.ok) { toast.error(r.error); return; }
      const steps = await Promise.all(r.steps.map(async (st) => ({ text: st.text, arasaac_id: (await findPicto(st.search)) ?? (await findPicto(st.text)) })));
      setEditing({ title: r.title, steps });
    } catch {
      toast.error("No se pudo crear con la voz. Inténtalo de nuevo.");
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="space-y-3">
      {q.isLoading && <Loader2 className="mx-auto size-6 animate-spin text-ink-soft" />}
      {!q.isLoading && items.length === 0 && (
        <p className="card-note p-4 text-center text-[13px] text-ink-soft">
          {kind === "SEQUENCE" ? "Todavía no hay secuencias." : "Todavía no hay historias sociales."}
          {canWrite && " Crea una o empieza con una plantilla."}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((s) => (
          <div key={s.id} className="card-note flex items-center gap-3 p-3">
            <button type="button" onClick={() => setOpen(s)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-cream">
                {s.steps[0]?.arasaac_id || s.steps[0]?.image_path ? (
                  <PictogramImage arasaacId={s.steps[0]?.arasaac_id ?? null} imagePath={s.steps[0]?.image_path ?? null} className="size-11 object-contain" />
                ) : kind === "SEQUENCE" ? (
                  <ListOrdered className="size-5" />
                ) : (
                  <BookOpen className="size-5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold">{s.title}</p>
                <p className="text-[12px] text-ink-soft">{s.steps.length} {kind === "SEQUENCE" ? "pasos" : "pictogramas"}</p>
              </div>
            </button>
            {canWrite && (
              <>
                <button type="button" onClick={() => setEditing({ id: s.id, title: s.title, steps: s.steps })} className="rounded-full bg-cream px-3 py-1.5 text-[12px] font-bold">
                  Editar
                </button>
                <button type="button" aria-label="Borrar" onClick={() => remove(s)} className="grid size-8 place-items-center rounded-full bg-cream">
                  <Trash2 className="size-4" />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {canWrite && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setEditing({ title: "", steps: [] })}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-coral px-4 py-3 text-[14px] font-bold text-coral-ink"
          >
            <Plus className="size-4" /> {kind === "SEQUENCE" ? "Nueva secuencia" : "Nueva historia social"}
          </button>
          <VoiceDictation label={kind === "SEQUENCE" ? "Crear secuencia por voz" : "Crear historia por voz"} disabled={drafting} onText={(t) => void fromVoice(t)} />
          {drafting && <p className="flex items-center gap-2 text-[13px] text-ink-soft"><Loader2 className="size-4 animate-spin" /> Preparando los pasos y pictogramas…</p>}
          <div className="flex flex-wrap gap-1.5">
            <span className="self-center text-[12px] text-ink-soft">Plantillas:</span>
            {TEMPLATES[kind].map((t) => (
              <button key={t.title} type="button" onClick={() => void fromTemplate(t)} className="chip-filter">
                {t.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {open && (kind === "SEQUENCE" ? <SequencePlayer s={open} onClose={() => setOpen(null)} /> : <StoryPlayer s={open} onClose={() => setOpen(null)} />)}
      {editing && (
        <SupportEditor
          kind={kind}
          patientId={patientId}
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}

function Overlay({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className="modal-panel max-h-[92dvh] w-full max-w-2xl overflow-y-auto bg-card p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 text-lg font-bold">{title}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-cream">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SequencePlayer({ s, onClose }: { s: Support; onClose: () => void }) {
  const [done, setDone] = useState<Set<number>>(new Set());
  const all = done.size === s.steps.length && s.steps.length > 0;
  useEffect(() => {
    if (all) speak("¡Muy bien! Has terminado.");
  }, [all]);
  return (
    <Overlay title={s.title} onClose={onClose}>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {s.steps.map((st, i) => {
          const ok = done.has(i);
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  const n = new Set(done);
                  if (ok) n.delete(i);
                  else {
                    n.add(i);
                    speak(st.text);
                  }
                  setDone(n);
                }}
                className={`relative flex w-full flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${ok ? "border-mint bg-mint/15 opacity-60" : "border-transparent bg-cream"}`}
              >
                <span className="absolute left-2 top-1 text-[12px] font-bold text-ink-soft">{i + 1}</span>
                {st.arasaac_id || st.image_path ? <PictogramImage arasaacId={st.arasaac_id} imagePath={st.image_path} className="size-20 object-contain" /> : <div className="size-20" />}
                <span className="text-center text-[13px] font-bold">{st.text}</span>
                {ok && <Check className="absolute right-2 top-2 size-5 text-mint" />}
              </button>
            </li>
          );
        })}
      </ol>
      {all && <p className="mt-4 rounded-2xl bg-mint/20 p-3 text-center text-lg font-bold">¡Muy bien! Has terminado 🎉</p>}
      <button type="button" onClick={() => setDone(new Set())} className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-ink-soft">
        <RotateCcw className="size-4" /> Empezar de nuevo
      </button>
    </Overlay>
  );
}

function StoryPlayer({ s, onClose }: { s: Support; onClose: () => void }) {
  return (
    <Overlay title={s.title} onClose={onClose}>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {s.steps.map((st, i) => (
          <li key={i}>
            <Button variant="ghost"
              type="button"
              onClick={() => speak(st.text)}
              className="relative flex h-auto w-full flex-col items-center gap-1 whitespace-normal rounded-2xl bg-cream p-2"
            >
              {st.arasaac_id || st.image_path ? (
                <PictogramImage arasaacId={st.arasaac_id} imagePath={st.image_path} className="size-20 object-contain" />
              ) : (
                <BookOpen className="size-16 text-ink-soft" />
              )}
              <span className="text-center text-[13px] font-bold leading-snug">{st.text}</span>
            </Button>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        onClick={() => speak(s.steps.map((st) => st.text).join(" "))}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-coral py-3 text-[14px] font-bold text-coral-ink"
      >
        <Volume2 className="size-4" /> Leer toda la historia
      </Button>
    </Overlay>
  );
}

function SupportEditor({
  kind,
  patientId,
  initial,
  onClose,
  onSaved,
}: {
  kind: "SEQUENCE" | "STORY";
  patientId: string;
  initial: { id?: string; title: string; steps: Step[] };
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [steps, setSteps] = useState(() => initial.steps.map((step, i) => ({ ...step, editorId: `initial-${i}` })));
  const nextId = useRef(0);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [pickIdx, setPickIdx] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<number[]>([]);
  const [searching, setSearching] = useState(false);
  const ownFileRef = useRef<HTMLInputElement>(null);
  const [uploadingOwn, setUploadingOwn] = useState(false);
  const ownImages = useQuery({
    queryKey: ["patient-pictograms", patientId, "own-images"],
    queryFn: async (): Promise<{ id: string; label: string; image_path: string | null }[]> => {
      const { data, error } = await supabase
        .from("patient_pictograms")
        .select("id, label, image_path")
        .eq("patient_id", patientId)
        .not("image_path", "is", null)
        .order("position");
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; label: string; image_path: string | null }[];
    },
  });

  const uploadOwn = async (file: File) => {
    if (pickIdx === null) return;
    setUploadingOwn(true);
    try {
      const path = await uploadPictogramImage(patientId, file);
      setSteps((s) => s.map((x, k) => (k === pickIdx ? { ...x, arasaac_id: null, image_path: path } : x)));
      setPickIdx(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir la imagen");
    }
    setUploadingOwn(false);
  };

  const searchPictos = async (term: string) => {
    const t = term.trim();
    if (!t) return;
    setSearching(true);
    try {
      const r = await fetch(`https://api.arasaac.org/v1/pictograms/es/search/${encodeURIComponent(t)}`);
      const data = r.ok ? ((await r.json()) as { _id: number }[]) : [];
      setResults(data.slice(0, 36).map((d) => d._id));
    } catch {
      setResults([]);
    }
    setSearching(false);
  };

  const add = async () => {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    const id = await findPicto(t);
    const editorId = `added-${nextId.current++}`;
    setSteps((s) => [...s, { text: t, arasaac_id: id, editorId }]);
    setText("");
    setBusy(false);
  };

  const save = async () => {
    if (!title.trim()) { toast.error("Escribe un título"); return; }
    if (steps.length === 0) { toast.error(kind === "SEQUENCE" ? "Añade al menos un paso" : "Añade al menos un pictograma"); return; }
    setBusy(true);
    const payload = { title: title.trim(), steps: steps.map(({ editorId: _editorId, ...step }) => step) as unknown as never };
    const { data: auth } = await supabase.auth.getUser();
    const res = initial.id
      ? await supabase.from("visual_supports").update(payload).eq("id", initial.id)
      : await supabase.from("visual_supports").insert({ ...payload, kind, patient_id: patientId, created_by: auth.user?.id ?? "" });
    setBusy(false);
    if (res.error) { toast.error(res.error.message); return; }
    toast.success("Guardado");
    onSaved();
  };

  return (
    <Overlay title={initial.id ? "Editar" : kind === "SEQUENCE" ? "Nueva secuencia" : "Nueva historia social"} onClose={onClose}>
      <div className="space-y-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" aria-label={kind === "SEQUENCE" ? "Nombre de la secuencia" : "Nombre de la historia social"} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[14px]" />
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return;
          setSteps((current) => {
            const from = current.findIndex((step) => step.editorId === active.id);
            const to = current.findIndex((step) => step.editorId === over.id);
            return from < 0 || to < 0 ? current : arrayMove(current, from, to);
          });
          setPickIdx(null);
        }}>
        <SortableContext items={steps.map((step) => step.editorId)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-1.5" aria-label={kind === "SEQUENCE" ? "Pictogramas de la secuencia" : "Pictogramas de la historia social"}>
          {steps.map((st, i) => (
            <SortableSupportItem key={st.editorId} id={st.editorId} text={st.text} arasaacId={st.arasaac_id} imagePath={st.image_path ?? null} number={kind === "SEQUENCE" ? i + 1 : null}
              onText={(value) => setSteps((s) => s.map((x) => x.editorId === st.editorId ? { ...x, text: value } : x))}
              onPick={() => { setPickIdx(i); setQ(st.text); void searchPictos(st.text); }}
              onRemove={() => { setSteps((s) => s.filter((x) => x.editorId !== st.editorId)); setPickIdx(null); }}
            />
          ))}
        </ul>
        </SortableContext>
        </DndContext>
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void add()}
            placeholder={kind === "SEQUENCE" ? "Paso (ej. Lavarse las manos)" : "Frase (ej. Espero mi turno)"}
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-[14px]"
          />
          <Button type="button" variant="outline" aria-label="Añadir pictograma" onClick={() => void add()} disabled={busy} className="rounded-md bg-cream px-3 font-bold">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          </Button>
        </div>
        {pickIdx !== null && (
          <div className="space-y-2 rounded-2xl border border-border bg-card p-3">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-bold">{kind === "SEQUENCE" ? `Elegir pictograma para el paso ${pickIdx + 1}` : "Elegir pictograma"}</p>
              <button type="button" onClick={() => setPickIdx(null)} className="text-[12px] font-bold text-ink-soft">Cerrar</button>
            </div>
            <div className="flex gap-2">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void searchPictos(q)}
                placeholder="Buscar en ARASAAC"
                className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-[14px]"
              />
              <button type="button" onClick={() => void searchPictos(q)} className="rounded-xl bg-cream px-3 text-[13px] font-bold">
                {searching ? <Loader2 className="size-4 animate-spin" /> : "Buscar"}
              </button>
            </div>
            <div className="space-y-1.5">
              <p className="text-[12px] font-bold text-ink-soft">Imágenes propias</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={ownFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadOwn(f);
                    e.target.value = "";
                  }}
                />
                <Button variant="ghost"
                  type="button"
                  onClick={() => ownFileRef.current?.click()}
                  disabled={uploadingOwn}
                  className="flex items-center gap-1.5 rounded-xl bg-cream px-3 py-2 text-[12px] font-bold"
                >
                  {uploadingOwn ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                  Subir imagen
                </Button>
                {(ownImages.data ?? []).map((img) => (
                  <Button variant="ghost"
                    key={img.id}
                    type="button"
                    title={img.label}
                    onClick={() => {
                      setSteps((s) => s.map((x, k) => (k === pickIdx ? { ...x, arasaac_id: null, image_path: img.image_path } : x)));
                      setPickIdx(null);
                    }}
                    className="rounded-xl border border-border bg-background p-1 hover:border-coral"
                  >
                    <PictogramImage imagePath={img.image_path} className="size-12 object-contain" />
                  </Button>
                ))}
              </div>
            </div>
            {results.length === 0 && !searching ? (
              <p className="text-[12px] text-ink-soft">Sin resultados.</p>
            ) : (
              <div className="grid max-h-64 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
                {results.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSteps((s) => s.map((x, k) => (k === pickIdx ? { ...x, arasaac_id: id, image_path: null } : x)));
                      setPickIdx(null);
                    }}
                    className="rounded-xl border border-border bg-background p-1 hover:border-coral"
                  >
                    <img src={arasaacUrl(id) ?? undefined} alt="" loading="lazy" className="aspect-square w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <button type="button" onClick={() => void save()} disabled={busy} className="w-full rounded-2xl bg-coral py-3 text-[14px] font-bold text-coral-ink">
          Guardar
        </button>
      </div>
    </Overlay>
  );
}

function TimerDisplay({ display, total, left, fullscreen = false }: {
  display: "CIRCLE" | "CELLS";
  total: number;
  left: number;
  fullscreen?: boolean;
}) {
  const frac = total > 0 ? left / total : 0;
  const { remainingAngle: angle, warningAngle } = timerAngles(total, left);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const color = frac > 0.5 ? "var(--color-mint)" : "var(--color-butter)";

  return display === "CELLS" ? (
    <div className="mx-auto w-full max-w-lg" role="timer" aria-label={`Quedan ${mm}:${ss}`}>
      <p className="mb-4 text-center font-display text-5xl font-bold tabular-nums">{mm}:{ss}</p>
      <ol className={`mx-auto grid w-full max-w-xs grid-cols-10 gap-1 overflow-y-auto ${fullscreen ? "max-h-[calc(100dvh-12rem)]" : "max-h-80"}`} aria-label="Intervalos de 5 segundos del temporizador">
        {timerCells(total, left).map((cell) => (
          <li key={cell.number} aria-label={`Intervalo ${cell.number} de 5 segundos: ${cell.crossed ? "transcurrido" : "pendiente"}`} className={`relative grid min-w-0 aspect-square place-items-center rounded border ${cell.warning ? "border-timer-warning bg-timer-warning/30" : cell.crossed ? "border-mint bg-mint/15" : "border-border bg-canvas"}`}>
            {cell.crossed && <X aria-hidden="true" className={`absolute inset-0 m-auto size-full p-0.5 ${cell.warning ? "text-timer-warning" : "text-mint"}`} />}
          </li>
        ))}
      </ol>
    </div>
  ) : (
    <div
      className="relative mx-auto grid size-[min(18rem,calc(100dvh-7rem),calc(100vw-2rem))] shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(var(--color-timer-warning) 0deg ${warningAngle}deg, ${color} ${warningAngle}deg ${angle}deg, var(--color-cream) ${angle}deg 360deg)` }}
      role="timer"
      aria-label={`Quedan ${mm}:${ss}`}
    >
      <div className="grid h-3/5 w-3/5 place-items-center rounded-full bg-card shadow-inner">
        <span className="font-display text-4xl font-bold tabular-nums sm:text-5xl">{mm}:{ss}</span>
      </div>
    </div>
  );
}

export function VisualTimer() {
  const [display, setDisplay] = useState<"CIRCLE" | "CELLS">("CIRCLE");
  const [total, setTotal] = useState(5 * 60);
  const [left, setLeft] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const [foreground, setForeground] = useState(false);
  const [custom, setCustom] = useState("");
  const endRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    endRef.current = Date.now() + left * 1000;
    const id = window.setInterval(() => {
      const rest = Math.max(0, Math.round(((endRef.current ?? 0) - Date.now()) / 1000));
      setLeft(rest);
      if (rest === 0) {
        setRunning(false);
        chime();
        speak("Se acabó el tiempo");
        if ("vibrate" in navigator) navigator.vibrate([300, 150, 300]);
      }
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const set = (min: number) => {
    setRunning(false);
    setTotal(min * 60);
    setLeft(min * 60);
  };

  return (
    <div className="mx-auto my-auto flex w-full max-w-lg flex-col items-center gap-4 p-5">
      <Dialog open={foreground} onOpenChange={(open) => { setForeground(open); if (!open) setRunning(false); }}>
        <DialogContent aria-describedby={undefined} className="left-0 top-0 z-[200] flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 items-center justify-center rounded-none border-0 bg-background p-4 sm:rounded-none [&>button]:right-5 [&>button]:top-5 [&>button]:p-3">
          <DialogTitle className="sr-only">Temporizador</DialogTitle>
          <TimerDisplay display={display} total={total} left={left} fullscreen />
        </DialogContent>
      </Dialog>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Tipo de temporizador">
        <Button variant={display === "CIRCLE" ? "default" : "secondary"} aria-pressed={display === "CIRCLE"} onClick={() => setDisplay("CIRCLE")}><Timer />Circular</Button>
        <Button variant={display === "CELLS" ? "default" : "secondary"} aria-pressed={display === "CELLS"} onClick={() => setDisplay("CELLS")}><ListOrdered />Casillas</Button>
      </div>
      <TimerDisplay display={display} total={total} left={left} />
      {left === 0 && <p className="text-lg font-bold">¡Tiempo terminado!</p>}
      <div className="flex gap-2">
        <Button type="button" onClick={() => { if (left > 0) { setRunning(true); setForeground(true); } }} className="flex h-auto items-center gap-2 rounded-full bg-coral px-6 py-3 text-[15px] font-bold text-coral-ink">
          {running ? <Pause className="size-5" /> : <Play className="size-5" />}
          {running ? "Pausar" : "Iniciar"}
        </Button>
        <button type="button" onClick={() => set(total / 60)} className="flex items-center gap-2 rounded-full bg-cream px-4 py-3 text-[14px] font-bold">
          <RotateCcw className="size-4" /> Reiniciar
        </button>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {TIMER_PRESET_SECONDS.map((seconds) => (
          <Button key={seconds} type="button" variant={total === seconds ? "default" : "outline"} size="sm" onClick={() => set(seconds / 60)} aria-pressed={total === seconds} className={`min-w-12 border-2 font-bold ${total === seconds ? "border-coral bg-coral text-coral-ink hover:bg-coral/90" : "border-border bg-card text-ink hover:bg-canvas"}`}>
            {seconds < 60 ? `${seconds} s` : `${seconds / 60} min`}
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          inputMode="numeric"
          value={custom}
          onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 3))}
          placeholder="Minutos"
          className="w-24 rounded-xl border border-border bg-background px-3 py-2 text-center text-[14px]"
        />
        <button type="button" onClick={() => Number(custom) > 0 && set(Number(custom))} className="rounded-xl bg-cream px-3 py-2 text-[13px] font-bold">
          Fijar
        </button>
      </div>
      <p className="text-center text-[12px] text-ink-soft">Aviso final suave, con voz y vibración.</p>
    </div>
  );
}

function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [523, 659, 784].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = "sine";
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.35);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.35 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.35 + 0.9);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.35);
      o.stop(ctx.currentTime + i * 0.35 + 1);
    });
  } catch {
    /* sin audio */
  }
}

export function VisualSupportDialog({ tab, patientId, patientName, canWrite, onClose }: {
  tab: SupportTab;
  patientId: string;
  patientName: string;
  canWrite: boolean;
  onClose: () => void;
}) {
  const titles: Record<SupportTab, string> = { TIMER: "Temporizador", STORY: "Historias sociales", SEQUENCE: "Secuencias", PICTOGRAMS: "Pictogramas" };
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[110] bg-ink/40" onClick={onClose}>
        <div className="modal-panel flex flex-col bg-cream p-4" role="dialog" aria-modal="true" aria-label={`${titles[tab]} de ${patientName}`} onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl">{titles[tab]} · {patientName}</h2>
            <Button variant="ghost" size="icon" aria-label="Cerrar apoyo" onClick={onClose}><X className="size-4" /></Button>
          </div>
          {tab === "TIMER" ? <div className="flex flex-1 flex-col"><VisualTimer /></div> : tab === "PICTOGRAMS" ? (
            <PictogramBoard patientId={patientId} patientName={patientName} canWrite={canWrite} embedded />
          ) : <SupportList kind={tab} patientId={patientId} canWrite={canWrite} />}
        </div>
      </div>
    </ModalPortal>
  );
}
