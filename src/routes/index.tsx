import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { FileDown, Pencil, Plus, Search, Sheet, X } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { LogEditor } from "@/components/LogEditor";
import { ShareAccess } from "@/components/ShareAccess";
import { exportExcel, exportPdf } from "@/lib/export";
import {
  KIND_ACCENT,
  KIND_LABEL,
  formatDay,
  formatTime,
  type LogKind,
  type TimelineEntry,
} from "@/lib/logs";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TEA ABALog · Registros bioconductuales por voz para TEA" },
      {
        name: "description",
        content:
          "Registra por voz descanso, alimentación, esfínteres y crisis. Línea de tiempo editable y exportable a Excel y PDF para acompañar a personas con TEA.",
      },
      { property: "og:title", content: "TEA ABALog · Registros bioconductuales por voz" },
      {
        property: "og:description",
        content:
          "Habla y la IA clasifica el registro: descanso, alimentación, esfínteres, medicación y crisis.",
      },
    ],
  }),
  component: LogsPage,
});

const KINDS: LogKind[] = ["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION"];

const FILTERS: { key: string; label: string; kinds?: LogKind[] }[] = [
  { key: "all", label: "Todo" },
  ...KINDS.map((k) => ({ key: k, label: KIND_LABEL[k], kinds: [k] })),
];

function LogsPage() {
  const [filter, setFilter] = useState("all");
  const [term, setTerm] = useState("");
  const [picker, setPicker] = useState(false);
  const [editing, setEditing] = useState<{ kind: LogKind; entry?: TimelineEntry } | null>(null);
  const [exporting, setExporting] = useState(false);

  return (
    <AppShell>
      {({ patient, patients, logs, loading }) => {
        const entries = logs?.entries ?? [];
        const active = FILTERS.find((f) => f.key === filter);
        const filtered = entries.filter((e) => {
          const kindOk = !active?.kinds || active.kinds.includes(e.kind);
          const text = `${e.title} ${e.subtitle} ${e.keywords}`.toLowerCase();
          return kindOk && (!term.trim() || text.includes(term.trim().toLowerCase()));
        });

        const runExport = async (kind: "excel" | "pdf") => {
          setExporting(true);
          try {
            if (kind === "excel") await exportExcel(patient.first_name, filtered);
            else await exportPdf(patient.first_name, filtered);
            toast.success(kind === "excel" ? "Excel descargado" : "PDF descargado");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "No se pudo exportar");
          } finally {
            setExporting(false);
          }
        };

        return (
          <>
            <p className="text-xs font-bold tracking-[0.2em] text-coral uppercase">Registros</p>
            <h1 className="mt-1 text-2xl text-balance sm:text-3xl">
              Día de {patient.first_name}
              {patient.birth_date ? `, ${ageOf(patient.birth_date)} años` : ""}
            </h1>
            <p className="mt-1 text-[13px] text-ink-soft">
              {entries[0] ? formatDay(entries[0].at) : formatDay(new Date().toISOString())}
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-xl border-2 border-ink/10 bg-cream px-3 py-3">
              <Search className="size-4 shrink-0 text-ink-soft" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Buscar: descanso, crisis, medicación…"
                className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft"
              />
            </div>

            <div className="mt-3 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {FILTERS.map((f) => (
                <div key={f.key} className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => setFilter(f.key)}
                    className={filter === f.key ? "chip-filter-active" : "chip-filter"}
                  >
                    {f.label}
                  </button>
                  {f.kinds && (
                    <button
                      onClick={() => setEditing({ kind: f.kinds![0]! })}
                      aria-label={`Añadir a mano un registro de ${f.label}`}
                      title={`Añadir a mano un registro de ${f.label}`}
                      className="grid size-9 place-items-center rounded-full bg-coral text-ink"
                    >
                      <Plus className="size-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>


            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                onClick={() => setPicker(true)}
                className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[14px] font-bold text-ink"
              >
                <Plus className="size-4" /> Añadir a mano
              </button>
              <button
                onClick={() => runExport("excel")}
                disabled={exporting}
                className="flex items-center justify-center gap-2 rounded-2xl border-2 border-ink/10 bg-cream py-3 text-[14px] font-bold disabled:opacity-60"
              >
                <Sheet className="size-4" /> Exportar Excel
              </button>
              <button
                onClick={() => runExport("pdf")}
                disabled={exporting}
                className="flex items-center justify-center gap-2 rounded-2xl border-2 border-ink/10 bg-cream py-3 text-[14px] font-bold disabled:opacity-60"
              >
                <FileDown className="size-4" /> Exportar PDF
              </button>
            </div>

            <DaySummary entries={entries} />

            <ShareAccess patients={patients} />

            <div className="relative mt-6">
              <div className="absolute top-2 bottom-2 left-[13px] w-[6px] rounded-full bg-ink/10" />
              <div className="space-y-3">
                {loading && <div className="card-note h-20 animate-pulse" />}
                {!loading && filtered.length === 0 && (
                  <div className="card-note ml-10 p-4">
                    <p className="font-bold">Todavía no hay registros.</p>
                    <p className="text-[13px] text-ink-soft">
                      Pulsa el micrófono y cuenta cómo va el día, o añádelo a mano.
                    </p>
                  </div>
                )}
                {filtered.map((e, i) => {
                  const accent = KIND_ACCENT[e.kind];
                  return (
                    <div
                      key={e.id}
                      className="animate-drop-in relative pl-10"
                      style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                    >
                      <span
                        className={`absolute top-4 left-[6px] size-4 rounded-full ring-4 ring-canvas ${accent.dot}`}
                      />
                      <div className="card-note p-3.5">
                        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                          <span
                            className={`grid size-9 shrink-0 place-items-center rounded-xl font-display text-sm font-semibold ${accent.tile}`}
                          >
                            {e.initial}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[15px] font-bold">{e.title}</p>
                            <p className="truncate text-[12px] text-ink-soft">
                              {formatTime(e.at)} · {e.subtitle}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`hidden rounded-full px-2.5 py-1 text-[11px] font-bold sm:inline ${accent.chip}`}
                            >
                              {KIND_LABEL[e.kind]}
                            </span>
                            <button
                              onClick={() => setEditing({ kind: e.kind, entry: e })}
                              aria-label={`Editar registro de ${KIND_LABEL[e.kind]}`}
                              className="grid size-9 place-items-center rounded-xl border-2 border-ink/10 bg-canvas"
                            >
                              <Pencil className="size-4" />
                            </button>
                          </div>
                        </div>

                        {e.abc && (
                          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {[
                              ["Antecedentes", e.abc.antecedent],
                              ["Desencadenantes", e.abc.triggers],
                              ["Consecuencia", e.abc.consequence],
                              ["Regulación", e.abc.regulation],
                            ].map(([label, value]) => (
                              <div key={label} className="rounded-xl bg-canvas p-2">
                                <p className="text-[10px] font-bold tracking-wide text-ink-soft uppercase">
                                  {label}
                                </p>
                                <p className="mt-0.5 text-[12px] font-bold">{value}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {picker && (
              <div className="fixed inset-0 z-50 flex items-end justify-center bg-canvas/80 px-3 pb-4 sm:items-center sm:pb-0">
                <div className="card-note w-full max-w-md p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-xl">¿Qué quieres registrar?</h2>
                    <button
                      onClick={() => setPicker(false)}
                      aria-label="Cerrar"
                      className="grid size-9 place-items-center rounded-xl border-2 border-ink/10 bg-canvas"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {KINDS.map((k) => (
                      <button
                        key={k}
                        onClick={() => {
                          setPicker(false);
                          setEditing({ kind: k });
                        }}
                        className={`rounded-2xl border-2 border-ink/10 px-3 py-4 text-[15px] font-bold ${KIND_ACCENT[k].chip}`}
                      >
                        {KIND_LABEL[k]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {editing && (
              <LogEditor
                patientId={patient.id}
                kind={editing.kind}
                entry={editing.entry}
                onClose={() => setEditing(null)}
              />
            )}
          </>
        );
      }}
    </AppShell>
  );
}

function ageOf(birth: string) {
  const b = new Date(birth);
  const diff = Date.now() - b.getTime();
  return Math.max(0, Math.floor(diff / (365.25 * 24 * 3600 * 1000)));
}

function DaySummary({ entries }: { entries: { kind: LogKind; at: string }[] }) {
  const today = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return entries.filter((e) => new Date(e.at).getTime() >= start.getTime());
  }, [entries]);

  const count = (k: LogKind) => today.filter((e) => e.kind === k).length;
  const crises = count("ABC");

  const cards = [
    {
      label: "Regulación",
      value: crises === 0 ? "Día estable" : `${crises} crisis hoy`,
      tone: crises === 0 ? "bg-mint/15 text-mint" : "bg-berry/15 text-berry",
    },
    {
      label: "Alimentación",
      value: `${count("MEAL")} registradas`,
      tone: "bg-butter/20 text-butter-ink",
    },
    { label: "Esfínteres", value: `${count("SPHINCTER")} registros`, tone: "bg-sky/15 text-sky" },
    { label: "Medicación", value: `${count("MEDICATION")} dosis`, tone: "bg-coral/15 text-coral" },
  ];

  return (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="card-note p-3">
          <p className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">{c.label}</p>
          <span
            className={`mt-2 inline-block rounded-full px-2.5 py-1 text-[12px] font-bold ${c.tone}`}
          >
            {c.value}
          </span>
        </div>
      ))}
    </div>
  );
}
