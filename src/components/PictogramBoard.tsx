import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ImagePlus, Loader2, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PictogramImage, uploadPictogramImage } from "@/components/PictogramImage";
import { CATALOG } from "@/components/Pictograms";
import { supabase } from "@/integrations/supabase/client";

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
  const [busy, setBusy] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { label: string; phrase: string }>>({});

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

  const toggle = async (arasaacId: number) => {
    if (!canWrite) return;
    const existing = byArasaac.get(arasaacId);
    const catalog = CATALOG.find((p) => p.arasaac_id === arasaacId);
    if (!catalog) return;
    setBusy(arasaacId);
    const { error } = existing
      ? await supabase.from("patient_pictograms").delete().eq("id", existing.id)
      : await supabase.from("patient_pictograms").insert({
          patient_id: patientId,
          label: catalog.label,
          phrase: catalog.phrase,
          arasaac_id: catalog.arasaac_id,
          position: rows.length,
        });
    setBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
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
          <p className="mt-1 text-[14px] text-ink-soft">
            Marca los pictogramas de ARASAAC que verá {patientName} en su tablero. Si no marcas
            ninguno, se muestran los básicos de agua, baño, descansar y dolor.
          </p>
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

      {chosen.isLoading && <div className="card-note mt-4 h-40 animate-pulse" />}

      {customRows.length > 0 && (
        <div className="mt-4">
          <h3 className="text-[14px] font-bold text-ink-soft">Imágenes propias</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {customRows.map((row) => (
              <div key={row.id} className="card-note p-2 ring-2 ring-coral">
                <div className="grid w-full place-items-center gap-1 rounded-md bg-canvas px-2 py-2">
                  <PictogramImage imagePath={row.image_path} className="h-20 w-24 object-contain" />
                  <span className="text-[13px] font-bold leading-tight">{row.label}</span>
                  {canWrite && (
                    <Button variant="ghost"
                      type="button"
                      onClick={() => void removeRow(row)}
                      className="flex items-center gap-1 text-[12px] font-bold text-ink-soft"
                    >
                      <Trash2 className="size-3.5" /> Quitar
                    </Button>
                  )}
                </div>
                {canWrite && (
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
        {CATALOG.map((item) => {
          if (item.arasaac_id === null || !item.image) return null;
          const aid = item.arasaac_id;
          const row = byArasaac.get(aid);
          const on = Boolean(row);
          return (
            <div
              key={item.arasaac_id}
              className={`card-note p-2 ${on ? "ring-2 ring-coral" : ""}`}
            >
              <Button variant="ghost"
                type="button"
                onClick={() => void toggle(aid)}
                disabled={!canWrite || busy === aid}
                className="grid h-auto w-full place-items-center gap-1 whitespace-normal rounded-md bg-canvas px-2 py-2 disabled:opacity-70"
              >
                <img src={item.image ?? undefined} alt="" className="h-20 w-24 object-contain" />
                <span className="text-[13px] font-bold leading-tight">
                  {row?.label ?? item.label}
                </span>
                <span className="flex items-center gap-1 text-[12px] font-bold text-ink-soft">
                  {busy === aid ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : on ? (
                    <Check className="size-3.5 text-coral" />
                  ) : null}
                  {on ? "En el tablero" : "Añadir"}
                </span>
              </Button>

              {on && row && canWrite && (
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
                    aria-label={`Nombre de ${item.label}`}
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
                    aria-label={`Frase de ${item.label}`}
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
    </>
  );
}
