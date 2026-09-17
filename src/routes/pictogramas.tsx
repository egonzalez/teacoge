import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { CATALOG } from "@/components/Pictograms";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/pictogramas")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Pictogramas del tablero · TEAcoge" },
      {
        name: "description",
        content:
          "Elige qué pictogramas de ARASAAC aparecen en el tablero de comunicación de cada persona y personaliza su nombre y su frase.",
      },
      { property: "og:title", content: "Pictogramas del tablero · TEAcoge" },
      {
        property: "og:description",
        content: "El equipo decide qué pictogramas de ARASAAC ve la persona en su tablero.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PictogramSettingsPage,
});

type Row = { id: string; label: string; phrase: string; arasaac_id: number | null; position: number };

function PictogramSettingsPage() {
  return (
    <AppShell>
      {({ patient, canWrite }) => (
        <Board patientId={patient.id} patientName={patient.first_name} canWrite={canWrite} />
      )}
    </AppShell>
  );
}

function Board({
  patientId,
  patientName,
  canWrite,
}: {
  patientId: string;
  patientName: string;
  canWrite: boolean;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { label: string; phrase: string }>>({});

  const chosen = useQuery({
    queryKey: ["patient-pictograms", patientId],
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await supabase
        .from("patient_pictograms")
        .select("id, label, phrase, arasaac_id, position")
        .eq("patient_id", patientId)
        .order("position");
      if (error) throw new Error(error.message);
      return (data ?? []) as Row[];
    },
  });

  const rows = chosen.data ?? [];
  const byArasaac = new Map(rows.filter((r) => r.arasaac_id).map((r) => [r.arasaac_id as number, r]));
  const refresh = () => qc.invalidateQueries({ queryKey: ["patient-pictograms", patientId] });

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
          <h1 className="text-2xl leading-tight sm:text-3xl">Pictogramas del tablero</h1>
          <p className="mt-1 text-[14px] text-ink-soft">
            Marca los pictogramas de ARASAAC que verá {patientName} en su tablero. Si no marcas
            ninguno, se muestran los básicos de agua, baño, descansar y dolor.
          </p>
        </div>
        <Link
          to="/"
          aria-label="Cerrar"
          className="grid size-9 shrink-0 place-items-center rounded-md bg-cream"
        >
          <X className="size-4" />
        </Link>
      </div>

      {!canWrite && (
        <p className="card-note mt-3 p-3 text-[14px] text-ink-soft">
          Con permiso de solo ver puedes consultar la selección, pero no cambiarla.
        </p>
      )}

      {chosen.isLoading && <div className="card-note mt-4 h-40 animate-pulse" />}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {CATALOG.map((item) => {
          const row = byArasaac.get(item.arasaac_id);
          const on = Boolean(row);
          return (
            <div
              key={item.arasaac_id}
              className={`card-note p-2 ${on ? "ring-2 ring-coral" : ""}`}
            >
              <button
                type="button"
                onClick={() => void toggle(item.arasaac_id)}
                disabled={!canWrite || busy === item.arasaac_id}
                className="grid w-full place-items-center gap-1 rounded-md bg-canvas px-2 py-2 disabled:opacity-70"
              >
                <img src={item.image} alt="" className="h-20 w-24 object-contain" />
                <span className="text-[13px] font-bold leading-tight">
                  {row?.label ?? item.label}
                </span>
                <span className="flex items-center gap-1 text-[12px] font-bold text-ink-soft">
                  {busy === item.arasaac_id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : on ? (
                    <Check className="size-3.5 text-coral" />
                  ) : null}
                  {on ? "En el tablero" : "Añadir"}
                </span>
              </button>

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
                    <button
                      type="button"
                      onClick={() => void saveText(row)}
                      className="flex items-center justify-center gap-1.5 rounded-md bg-coral py-2 text-[13px] font-bold text-coral-ink"
                    >
                      <Save className="size-3.5" /> Guardar
                    </button>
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
