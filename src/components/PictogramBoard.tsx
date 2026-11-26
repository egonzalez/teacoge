import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ImagePlus, Loader2, Pencil, Plus, Save, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PictogramImage, uploadPictogramImage } from "@/components/PictogramImage";
import { ModalPortal } from "@/components/ModalPortal";
import { supabase } from "@/integrations/supabase/client";
import { speakPictogram } from "@/lib/pictogramSpeech";
import { defaultPictograms } from "@/lib/defaultPictograms";

type Row = { id: string; label: string; phrase: string; arasaac_id: number | null; image_path: string | null; position: number };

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
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<{ id: number; label: string }[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [newPhrase, setNewPhrase] = useState("");
  const searchRequest = useRef(0);

  const chosen = useQuery({
    queryKey: ["patient-pictograms", patientId],
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await supabase
        .from("patient_pictograms")
        .select("id, label, phrase, arasaac_id, image_path, position")
        .eq("patient_id", patientId)
        .order("position");
      if (error) throw new Error(error.message);
      return (data ?? []) as Row[];
    },
  });

  const rows = chosen.data ?? [];
  const byArasaac = new Map(rows.filter((r) => r.arasaac_id).map((r) => [r.arasaac_id as number, r]));
  const refresh = () => qc.invalidateQueries({ queryKey: ["patient-pictograms", patientId] });

  const customRows = rows.filter((r) => r.image_path);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const uploadOwn = async (file: File) => {
    if (!canWrite) return;
    setUploading(true);
    try {
      const path = await uploadPictogramImage(patientId, file);
      const label = file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Imagen propia";
      const { error } = await supabase.from("patient_pictograms").insert({
        patient_id: patientId,
        label,
        phrase: label,
        arasaac_id: null,
        image_path: path,
        position: rows.length,
      });
      if (error) throw new Error(error.message);
      await refresh();
      toast.success("Imagen añadida al tablero");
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

  const search = async () => {
    const query = term.trim();
    if (!query) return;
    const request = ++searchRequest.current;
    setSearching(true);
    setSelected(null);
    setResults([]);
    setSearched(false);
    try {
      const response = await fetch(`https://api.arasaac.org/v1/pictograms/es/search/${encodeURIComponent(query)}`);
      if (!response.ok) throw new Error("No se pudo consultar ARASAAC");
      const data = await response.json() as { _id: number; keywords?: { keyword: string }[] }[];
      if (request !== searchRequest.current) return;
      setResults(data.slice(0, 60).map((item) => ({ id: item._id, label: item.keywords?.[0]?.keyword || query })));
      setSearched(true);
    } catch {
      if (request === searchRequest.current) toast.error("No se pudo consultar ARASAAC. Inténtalo de nuevo.");
    } finally {
      if (request === searchRequest.current) setSearching(false);
    }
  };

  const addArasaac = async () => {
    if (!canWrite || selected === null || !newLabel.trim() || !newPhrase.trim()) return;
    if (byArasaac.has(selected)) { toast.error("Este pictograma ya está en el tablero"); return; }
    setBusy(selected);
    const { error } = await supabase.from("patient_pictograms").insert({
      patient_id: patientId,
      label: newLabel.trim(),
      phrase: newPhrase.trim(),
      arasaac_id: selected,
      position: rows.length,
    });
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
    setSearchOpen(false);
    setSelected(null);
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
        {canWrite && (
          <>
            <input
              ref={fileRef}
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
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex shrink-0 items-center gap-1.5 rounded-md bg-cream px-3 py-2 text-[13px] font-bold"
            >
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
              Imagen propia
            </Button>
          </>
        )}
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
        <Button variant="outline" onClick={() => { setSearchOpen(true); setSelected(null); }}>
          <Plus className="size-4" /> Añadir de ARASAAC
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
          <Button key={item.arasaac_id} variant="ghost"
            aria-label={`Escuchar ${item.label}`}
            onClick={() => speakPictogram(item.phrase)}
            className="card-note flex h-auto flex-col gap-1 whitespace-normal p-2 active:scale-95 transition-transform">
            <PictogramImage arasaacId={item.arasaac_id} className="h-20 w-24 object-contain" />
            <span className="text-[13px] font-bold leading-tight">{item.label}</span>
          </Button>
        ))}
        {rows.filter((row) => !row.image_path && row.arasaac_id !== null).map((row) => {
          const aid = row.arasaac_id;
          return (
            <div
              key={row.id}
              className="card-note p-2"
            >
              <div role="button" tabIndex={0} aria-label={`Escuchar ${row.label}`} onClick={() => speakPictogram(row.phrase || row.label)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); speakPictogram(row.phrase || row.label); } }} className="grid w-full cursor-pointer place-items-center gap-1 rounded-md bg-canvas px-2 py-2 active:scale-95 transition-transform">
                <PictogramImage arasaacId={aid} className="h-20 w-24 object-contain" />
                <span className="text-[13px] font-bold leading-tight">
                  {row.label}
                </span>
                {edit && <Button variant="ghost" size="sm" aria-label={`Quitar ${row.label}`} onClick={(e) => { e.stopPropagation(); void removeRow(row); }}>
                  <Trash2 className="size-3.5" /> Quitar
                </Button>}
              </div>

              {edit && (
                <div className="mt-2 grid gap-1.5">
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
          <div className="modal-panel bg-card p-4" role="dialog" aria-modal="true" aria-label="Añadir pictograma de ARASAAC">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">Añadir de ARASAAC</h2>
              <Button variant="ghost" size="icon" aria-label="Cerrar búsqueda" onClick={() => { searchRequest.current++; setSearching(false); setSearchOpen(false); }}><X className="size-4" /></Button>
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
              <input aria-label="Buscar en ARASAAC" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar pictograma" className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2" />
              <Button type="submit" disabled={searching || !term.trim()}><Search className="size-4" />Buscar</Button>
            </form>
            {searching && <Loader2 className="mx-auto my-4 size-6 animate-spin" />}
            {searched && results.length === 0 && <p className="my-4 text-ink-soft">Sin resultados.</p>}
            {selected !== null && <form className="my-4 grid gap-2" onSubmit={(e) => { e.preventDefault(); void addArasaac(); }}>
              <PictogramImage arasaacId={selected} className="mx-auto size-24 object-contain" />
              <label className="grid gap-1 text-sm">Nombre<input required value={newLabel} onChange={(e) => setNewLabel(e.target.value)} className="rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="grid gap-1 text-sm">Frase<input required value={newPhrase} onChange={(e) => setNewPhrase(e.target.value)} className="rounded-md border border-border bg-background px-3 py-2" /></label>
              <Button type="submit" disabled={busy !== null || !newLabel.trim() || !newPhrase.trim()}>{busy !== null ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Añadir al tablero</Button>
            </form>}
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
              {results.map((item) => <Button key={item.id} variant="outline" disabled={byArasaac.has(item.id)} aria-label={`Seleccionar ${item.label} (${item.id})`} aria-pressed={selected === item.id}
                className={`flex h-auto flex-col gap-1 whitespace-normal p-2 ${selected === item.id ? "ring-2 ring-coral" : ""}`}
                onClick={() => { setSelected(item.id); setNewLabel(item.label); setNewPhrase(item.label); }}>
                <PictogramImage arasaacId={item.id} className="h-20 w-full object-contain" /><span className="text-xs">{item.label}</span>
              </Button>)}
            </div>
          </div>
        </div>
      </ModalPortal>}
    </>
  );
}
