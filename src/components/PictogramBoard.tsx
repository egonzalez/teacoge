import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ImagePlus, Loader2, Mic, Pencil, Plus, Save, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PictogramImage, uploadPictogramImage } from "@/components/PictogramImage";
import { ModalPortal } from "@/components/ModalPortal";
import { supabase } from "@/integrations/supabase/client";
import { speakPictogram } from "@/lib/pictogramSpeech";
import { defaultPictograms } from "@/lib/defaultPictograms";
import { usePictogramSearch } from "@/components/usePictogramSearch";
import { VoiceDictation } from "@/components/VoiceDictation";

type Row = { id: string; label: string; phrase: string; symbol_id: number | null; image_path: string | null; position: number };

export function PictogramBoard({
  patientId,
  patientName,
  canWrite,
  embedded = false,
}: {
  patientId: string;
  patientName: string;
  canWrite: boolean;
  embedded?: boolean;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const edit = canWrite && editing;
  const [busy, setBusy] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { label: string; phrase: string }>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [term, setTerm] = useState("");
  const { results: found, searching, searched, failed, search: runSearch, reset: resetSearch } = usePictogramSearch(60);
  const results = found.map((item) => ({ id: item.id, label: item.label.charAt(0).toUpperCase() + item.label.slice(1) }));
  const [replacing, setReplacing] = useState<Row | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newPhrase, setNewPhrase] = useState("");
  const [source, setSource] = useState<"CATALOG" | "OWN" | "VOICE">("CATALOG");
  const [ownFile, setOwnFile] = useState<File | null>(null);
  const [ownPreview, setOwnPreview] = useState<string | null>(null);

  const chosen = useQuery({
    queryKey: ["patient-pictograms", patientId],
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await supabase
        .from("patient_pictograms")
        .select("id, label, phrase, symbol_id, image_path, position")
        .eq("patient_id", patientId)
        .order("position");
      if (error) throw new Error(error.message);
      return (data ?? []) as Row[];
    },
  });

  const rows = chosen.data ?? [];
  const bySymbol = new Map(rows.filter((r) => r.symbol_id).map((r) => [r.symbol_id as number, r]));
  const refresh = () => qc.invalidateQueries({ queryKey: ["patient-pictograms", patientId] });

  const customRows = rows.filter((r) => r.image_path);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const chooseOwn = (file: File) => {
    if (ownPreview) URL.revokeObjectURL(ownPreview);
    setOwnFile(file);
    setOwnPreview(URL.createObjectURL(file));
    const label = file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Imagen propia";
    setNewLabel(label);
    setNewPhrase(label);
  };

  const closeAdd = () => {
    resetSearch();
    setReplacing(null);
    setSearchOpen(false);
    setSelected(null);
    setOwnFile(null);
    if (ownPreview) URL.revokeObjectURL(ownPreview);
    setOwnPreview(null);
  };

  const uploadOwn = async () => {
    const file = ownFile;
    if (!canWrite || !file || !newLabel.trim() || !newPhrase.trim()) return;
    setUploading(true);
    try {
      const path = await uploadPictogramImage(patientId, file);
      const { error } = await supabase.from("patient_pictograms").insert({
        patient_id: patientId,
        label: newLabel.trim(),
        phrase: newPhrase.trim(),
        symbol_id: null,
        image_path: path,
        position: rows.length,
      });
      if (error) throw new Error(error.message);
      await refresh();
      closeAdd();
      toast.success("Pictograma añadido al tablero");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir la imagen");
    }
    setUploading(false);
  };

  const removeRow = async (row: Row) => {
    const { error } = await supabase.from("patient_pictograms").delete().eq("id", row.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
  };

  const search = async (value = term) => {
    if (!value.trim()) return;
    setSelected(null);
    await runSearch(value);
  };

  /** Cambia la imagen de un pictograma ya guardado, conservando su nombre y su frase. */
  const openReplace = (row: Row) => {
    setReplacing(row);
    setSource("CATALOG");
    setSelected(null);
    setOwnFile(null);
    setTerm(row.label);
    setSearchOpen(true);
    void runSearch(row.label);
  };

  const replaceImage = async () => {
    const row = replacing;
    if (!canWrite || !row) return;
    if (source !== "OWN" && selected === null) return;
    if (source === "OWN" && !ownFile) return;
    setUploading(true);
    try {
      const change = source === "OWN" && ownFile
        ? { symbol_id: null, image_path: await uploadPictogramImage(patientId, ownFile) }
        : { symbol_id: selected, image_path: null };
      const { error } = await supabase.from("patient_pictograms").update(change).eq("id", row.id);
      if (error) throw new Error(error.message);
      await refresh();
      closeAdd();
      toast.success("Imagen del pictograma cambiada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo cambiar la imagen");
    }
    setUploading(false);
  };

  const addSymbol = async () => {
    if (!canWrite || selected === null || !newLabel.trim() || !newPhrase.trim()) return;
    if (bySymbol.has(selected)) { toast.error("Este pictograma ya está en el tablero"); return; }
    setBusy(selected);
    const { error } = await supabase.from("patient_pictograms").insert({
      patient_id: patientId,
      label: newLabel.trim(),
      phrase: newPhrase.trim(),
      symbol_id: selected,
      position: rows.length,
    });
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
    closeAdd();
    toast.success("Pictograma añadido al tablero");
  };

  const saveText = async (row: Row) => {
    const draft = drafts[row.id];
    if (!draft) return;
    const { error } = await supabase
      .from("patient_pictograms")
      .update({ label: draft.label.trim() || row.label, phrase: draft.phrase.trim() || row.phrase })
      .eq("id", row.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDrafts((d) => {
      const next = { ...d };
      delete next[row.id];
      return next;
    });
    await refresh();
    toast.success("Pictograma actualizado");
  };

  return (
    <>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-tight">Pictogramas del tablero</h2>
        </div>
        {!embedded && <Link
          to="/"
          aria-label="Cerrar"
          className="grid size-9 shrink-0 place-items-center rounded-md bg-cream"
        >
          <X className="size-4" />
        </Link>}
      </div>

      {!canWrite && (
        <p className="card-note mt-3 p-3 text-[14px] text-ink-soft">
          Con permiso de solo ver puedes consultar la selección, pero no cambiarla.
        </p>
      )}

      {canWrite && <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => { setReplacing(null); setSearchOpen(true); setSelected(null); setSource("CATALOG"); }}>
          <Plus className="size-4" /> Añadir pictograma
        </Button>
        <Button variant={editing ? "default" : "outline"} aria-pressed={editing} onClick={() => { setEditing((v) => !v); setDrafts({}); }}>
          {editing ? <><Check className="size-4" /> Terminar edición</> : <><Pencil className="size-4" /> Editar</>}
        </Button>
      </div>}
      <p className="mt-2 text-[13px] text-ink-soft">Pulsa un pictograma para escuchar su frase.</p>

      {chosen.isLoading && <div className="card-note mt-4 h-40 animate-pulse" />}

      {customRows.length > 0 && (
        <div className="mt-4">
          <h3 className="text-[14px] font-bold text-ink-soft">Imágenes propias</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {customRows.map((row) => (
              <div key={row.id} className="card-note p-2 ring-2 ring-coral">
                <div role="button" tabIndex={0} aria-label={`Escuchar ${row.label}`} onClick={() => speakPictogram(row.phrase || row.label)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); speakPictogram(row.phrase || row.label); } }} className="grid w-full cursor-pointer place-items-center gap-1 rounded-md bg-canvas px-2 py-2 active:scale-95 transition-transform">
                  <PictogramImage imagePath={row.image_path} className="h-20 w-24 object-contain" />
                  <span className="text-[13px] font-bold leading-tight">{row.label}</span>
                  {edit && (
                    <Button variant="ghost"
                      type="button"
                      onClick={(e) => { e.stopPropagation(); void removeRow(row); }}
                      className="flex items-center gap-1 text-[12px] font-bold text-ink-soft"
                    >
                      <Trash2 className="size-3.5" /> Quitar
                    </Button>
                  )}
                </div>
                {edit && (
                  <div className="mt-2 grid gap-1.5">
                    <Button type="button" variant="outline" size="sm" aria-label={`Cambiar imagen de ${row.label}`} onClick={() => openReplace(row)}>
                      <Search className="size-3.5" /> Cambiar imagen
                    </Button>
                    <input
                      value={drafts[row.id]?.label ?? row.label}
                      onChange={(e) =>
                        setDrafts((d) => ({
                          ...d,
                          [row.id]: {
                            label: e.target.value,
                            phrase: d[row.id]?.phrase ?? row.phrase,
                          },
                        }))
                      }
                      aria-label={`Nombre de ${row.label}`}
                      className="rounded-md bg-cream px-2 py-2 text-[13px] font-semibold outline-none"
                    />
                    <input
                      value={drafts[row.id]?.phrase ?? row.phrase}
                      onChange={(e) =>
                        setDrafts((d) => ({
                          ...d,
                          [row.id]: {
                            label: d[row.id]?.label ?? row.label,
                            phrase: e.target.value,
                          },
                        }))
                      }
                      aria-label={`Frase de ${row.label}`}
                      className="rounded-md bg-cream px-2 py-2 text-[13px] font-semibold outline-none"
                    />
                    {drafts[row.id] && (
                      <Button variant="ghost"
                        type="button"
                        onClick={() => void saveText(row)}
                        className="flex items-center justify-center gap-1.5 rounded-md bg-coral py-2 text-[13px] font-bold text-coral-ink"
                      >
                        <Save className="size-3.5" /> Guardar
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {defaultPictograms(rows.length, chosen.isSuccess).map((item) => (
          <Button key={item.symbol_id} variant="ghost"
            aria-label={`Escuchar ${item.label}`}
            onClick={() => speakPictogram(item.phrase)}
            className="card-note flex h-auto flex-col gap-1 whitespace-normal p-2 active:scale-95 transition-transform">
            <PictogramImage symbolId={item.symbol_id} className="h-20 w-24 object-contain" />
            <span className="text-[13px] font-bold leading-tight">{item.label}</span>
          </Button>
        ))}
        {rows.filter((row) => !row.image_path).map((row) => {
          const aid = row.symbol_id;
          return (
            <div
              key={row.id}
              className="card-note p-2"
            >
              <div role="button" tabIndex={0} aria-label={`Escuchar ${row.label}`} onClick={() => speakPictogram(row.phrase || row.label)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); speakPictogram(row.phrase || row.label); } }} className="grid w-full cursor-pointer place-items-center gap-1 rounded-md bg-canvas px-2 py-2 active:scale-95 transition-transform">
                <PictogramImage symbolId={aid} className="h-20 w-24 object-contain" />
                <span className="text-[13px] font-bold leading-tight">
                  {row.label}
                </span>
                {edit && <Button variant="ghost" size="sm" aria-label={`Quitar ${row.label}`} onClick={(e) => { e.stopPropagation(); void removeRow(row); }}>
                  <Trash2 className="size-3.5" /> Quitar
                </Button>}
              </div>

              {edit && (
                <div className="mt-2 grid gap-1.5">
                  <Button type="button" variant="outline" size="sm" aria-label={`Cambiar imagen de ${row.label}`} onClick={() => openReplace(row)}>
                    <Search className="size-3.5" /> Cambiar imagen
                  </Button>
                  <input
                    value={drafts[row.id]?.label ?? row.label}
                    onChange={(e) =>
                      setDrafts((d) => ({
                        ...d,
                        [row.id]: {
                          label: e.target.value,
                          phrase: d[row.id]?.phrase ?? row.phrase,
                        },
                      }))
                    }
                    aria-label={`Nombre de ${row.label}`}
                    className="rounded-md bg-cream px-2 py-2 text-[13px] font-semibold outline-none"
                  />
                  <input
                    value={drafts[row.id]?.phrase ?? row.phrase}
                    onChange={(e) =>
                      setDrafts((d) => ({
                        ...d,
                        [row.id]: {
                          label: d[row.id]?.label ?? row.label,
                          phrase: e.target.value,
                        },
                      }))
                    }
                    aria-label={`Frase de ${row.label}`}
                    className="rounded-md bg-cream px-2 py-2 text-[13px] font-semibold outline-none"
                  />
                  {drafts[row.id] && (
                    <Button variant="ghost"
                      type="button"
                      onClick={() => void saveText(row)}
                      className="flex items-center justify-center gap-1.5 rounded-md bg-coral py-2 text-[13px] font-bold text-coral-ink"
                    >
                      <Save className="size-3.5" /> Guardar
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {searchOpen && <ModalPortal>
        <div className="fixed inset-0 z-[160] bg-ink/40">
          <div className="modal-panel bg-card p-4" role="dialog" aria-modal="true" aria-label={replacing ? `Cambiar imagen de ${replacing.label}` : "Añadir pictograma"}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">{replacing ? `Cambiar imagen de «${replacing.label}»` : "Añadir pictograma"}</h2>
              <Button variant="ghost" size="icon" aria-label="Cerrar búsqueda" onClick={closeAdd}><X className="size-4" /></Button>
            </div>
            <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label="Origen del pictograma">
              {([["CATALOG", "Catálogo", Search], ["OWN", "Imagen propia", ImagePlus], ["VOICE", "Por voz", Mic]] as const).map(([key, text, Icon]) => (
                <Button key={key} type="button" role="tab" aria-selected={source === key} variant={source === key ? "default" : "outline"} className="h-auto whitespace-normal py-2"
                  onClick={() => { setSource(key); setSelected(null); setOwnFile(null); }}>
                  <Icon className="size-4" /> {text}
                </Button>
              ))}
            </div>
            {source === "CATALOG" && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
              <input aria-label="Buscar en el catálogo" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar pictograma" className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2" />
              <Button type="submit" disabled={searching || !term.trim()}><Search className="size-4" />Buscar</Button>
            </form>}
            {source === "VOICE" && <div className="grid gap-2">
              <p className="text-[13px] text-ink-soft">Di el nombre del pictograma, por ejemplo «agua» o «parque».</p>
              <VoiceDictation label="Decir pictograma" onText={(t) => { setTerm(t); void search(t); }} />
              {term && <p className="text-[13px]">Buscando: <b>{term}</b></p>}
            </div>}
            {source === "OWN" && <div className="grid gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) chooseOwn(f); e.target.value = ""; }} />
              <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><ImagePlus className="size-4" /> {ownFile ? "Cambiar imagen" : "Elegir imagen"}</Button>
            </div>}
            {source !== "OWN" && <p className="mt-2 text-[12px] text-ink-soft">Busca en español: también se traduce al inglés para encontrar más símbolos. Símbolos Mulberry © Steve Lee, licencia CC BY-SA.</p>}
            {source !== "OWN" && failed && <p className="my-4 text-ink-soft">No se pudo cargar el catálogo. Inténtalo de nuevo.</p>}
            {source !== "OWN" && searching && results.length === 0 && <Loader2 className="mx-auto my-4 size-6 animate-spin" />}
            {source !== "OWN" && searched && !searching && results.length === 0 && <p className="my-4 text-ink-soft">Sin resultados.</p>}
            {replacing && (source === "OWN" ? ownFile !== null : selected !== null) && <div className="my-4 grid gap-2">
              {source === "OWN" ? (ownPreview && <img src={ownPreview} alt="Imagen elegida" className="mx-auto size-24 object-contain" />) : selected !== null && <PictogramImage symbolId={selected} className="mx-auto size-24 object-contain" />}
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" onClick={closeAdd}>Cancelar</Button>
                <Button type="button" disabled={uploading} onClick={() => void replaceImage()}>{uploading ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Usar esta imagen</Button>
              </div>
            </div>}
            {!replacing && (source === "OWN" ? ownFile !== null : selected !== null) && <form className="my-4 grid gap-2" onSubmit={(e) => { e.preventDefault(); void (source === "OWN" ? uploadOwn() : addSymbol()); }}>
              {source === "OWN" ? (ownPreview && <img src={ownPreview} alt="Imagen elegida" className="mx-auto size-24 object-contain" />) : selected !== null && <PictogramImage symbolId={selected} className="mx-auto size-24 object-contain" />}
              <label className="grid gap-1 text-sm">Nombre<input required value={newLabel} onChange={(e) => setNewLabel(e.target.value)} className="rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="grid gap-1 text-sm">Frase<input required value={newPhrase} onChange={(e) => setNewPhrase(e.target.value)} className="rounded-md border border-border bg-background px-3 py-2" /></label>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" onClick={closeAdd}>Cancelar</Button>
                <Button type="submit" disabled={busy !== null || uploading || !newLabel.trim() || !newPhrase.trim()}>{busy !== null || uploading ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Añadir al tablero</Button>
              </div>
            </form>}
            {source !== "OWN" && <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
              {results.map((item) => <Button key={item.id} variant="outline" disabled={bySymbol.has(item.id) && bySymbol.get(item.id)?.id !== replacing?.id} aria-label={`Seleccionar ${item.label} (${item.id})`} aria-pressed={selected === item.id}
                className={`flex h-auto flex-col gap-1 whitespace-normal p-2 ${selected === item.id ? "ring-2 ring-coral" : ""}`}
                onClick={() => { setSelected(item.id); setNewLabel(item.label); setNewPhrase(item.label); }}>
                <PictogramImage symbolId={item.id} className="h-20 w-full object-contain" /><span className="text-xs">{item.label}</span>
              </Button>)}
            </div>}
          </div>
        </div>
      </ModalPortal>}
    </>
  );
}
