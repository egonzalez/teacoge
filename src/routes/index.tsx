import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/AppShell";
import { LogEditor } from "@/components/LogEditor";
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
      { title: "ContiGO · Registros bioconductuales por voz para TEA" },
      {
        name: "description",
        content:
          "Registra por voz descanso, alimentación, esfínteres y crisis. Línea de tiempo editable y exportable a Excel y PDF para acompañar a personas con TEA.",
      },
      { property: "og:title", content: "ContiGO · Registros bioconductuales por voz" },
      {
        property: "og:description",
        content:
          "Habla y la IA clasifica el registro: descanso, alimentación, esfínteres, medicación y crisis.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LogsPage,
});

const KINDS: LogKind[] = ["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION"];

const FILTERS: { key: string; label: string; kinds?: LogKind[] }[] = [
  { key: "all", label: "Todo" },
  ...KINDS.map((k) => ({ key: k, label: KIND_LABEL[k], kinds: [k] })),
];

function crisisSeries(entries: TimelineEntry[]) {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "ABC") continue;
    const day = e.at.slice(0, 10);
    const raw = e.row["intensity"];
    const intensity = typeof raw === "number" ? raw : 0;
    byDay.set(day, (byDay.get(day) ?? 0) + intensity);
  }
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-30)
    .map(([day, total]) => ({
      day,
      label: new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
      }),
      total,
    }));
}

function CrisisChart({ entries }: { entries: TimelineEntry[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const data = crisisSeries(entries);
  if (data.length === 0) return null;

  return (
    <div className="card-note mt-4 p-3.5">
      <p className="text-[17px] font-extrabold">Crisis por día</p>
      <p className="text-[13px] text-ink-soft">Suma de la intensidad de las crisis de cada día.</p>
      <div className="mt-3 h-56 w-full">
        {ready && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="currentColor" opacity={0.15} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value: number) => [`${value}`, "Intensidad total"]}
                labelFormatter={(label: string) => `Día ${label}`}
              />
              <Line
                type="monotone"
                dataKey="total"
                stroke="var(--color-berry, #b3306b)"
                strokeWidth={3}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function LogsPage() {
  const [filter, setFilter] = useState("all");
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<{ kind: LogKind; entry?: TimelineEntry } | null>(null);
  const [picking, setPicking] = useState(false);

  return (
    <AppShell>
      {({ patient, logs, loading }) => {
        const entries = logs?.entries ?? [];
        const active = FILTERS.find((f) => f.key === filter);
        const filtered = entries.filter((e) => {
          const kindOk = !active?.kinds || active.kinds.includes(e.kind);
          const text = `${e.title} ${e.subtitle} ${e.keywords}`.toLowerCase();
          return kindOk && (!term.trim() || text.includes(term.trim().toLowerCase()));
        });

        const groups = new Map<string, TimelineEntry[]>();
        for (const e of [...filtered].sort((a, b) => (a.at < b.at ? 1 : -1))) {
          const day = e.at.slice(0, 10);
          groups.set(day, [...(groups.get(day) ?? []), e]);
        }

        return (
          <>
            <h1 className="text-2xl text-balance sm:text-3xl">{patient.first_name}</h1>
            <p className="mt-1 text-[15px] text-ink-soft">
              {filtered.length} registro{filtered.length === 1 ? "" : "s"}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {FILTERS.map((f) => {
                const on = filter === f.key;
                return (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    aria-pressed={on}
                    className={on ? "chip-filter-active" : "chip-filter"}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl border-2 border-ink/10 bg-cream px-3 py-2.5">
              <Search className="size-4 shrink-0 text-ink-soft" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Buscar registro…"
                className="w-full min-w-0 bg-transparent text-[16px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft"
              />
            </div>

            <CrisisChart entries={entries} />

            <button
              onClick={() => setPicking(true)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink"
            >
              <Plus className="size-5" strokeWidth={3} />
              Añadir registro
            </button>

            {loading && <div className="card-note mt-4 h-32 animate-pulse" />}

            {!loading && filtered.length === 0 && (
              <p className="card-note mt-4 p-5 text-[15px] text-ink-soft">
                No hay registros con estos filtros.
              </p>
            )}

            <div className="mt-4 grid gap-3">
              {[...groups.entries()].map(([day, list]) => (
                <div key={day} className="card-note p-3.5">
                  <div className="flex items-center gap-2.5">
                    <p className="min-w-0 flex-1 text-[15px] font-extrabold">
                      {formatDay(`${day}T12:00:00.000Z`)}
                    </p>
                    <span className="rounded-full bg-coral/15 px-2.5 py-0.5 text-[13px] font-bold text-coral">
                      {list.length} registro{list.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="mt-2 space-y-2">
                    {list.map((e) => (
                      <div key={e.id} className="rounded-xl border-2 border-ink/10 bg-canvas p-2.5">
                        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2">
                          <span
                            className={`grid size-9 place-items-center rounded-xl font-display text-sm font-semibold ${KIND_ACCENT[e.kind].tile}`}
                          >
                            {KIND_LABEL[e.kind][0]}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                            <p className="truncate text-[13px] text-ink-soft">
                              {KIND_LABEL[e.kind]} · {formatTime(e.at)} · {e.subtitle}
                            </p>
                          </div>
                          <button
                            onClick={() => setEditing({ kind: e.kind, entry: e })}
                            aria-label={`Editar registro de ${KIND_LABEL[e.kind]}`}
                            className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-ink/10 bg-cream"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                        </div>

                        {e.abc && (e.abc.antecedent || e.abc.triggers || e.abc.regulation) && (
                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            {[
                              ["Ant.", e.abc.antecedent],
                              ["Desc.", e.abc.triggers],
                              ["Reg.", e.abc.regulation],
                            ]
                              .filter(([, v]) => v && v !== "—")
                              .map(([label, value]) => (
                                <div key={label} className="rounded-lg bg-cream px-2 py-1">
                                  <p className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                                    {label}
                                  </p>
                                  <p className="text-[13px] font-bold leading-tight">{value}</p>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {picking && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Elegir tipo de registro"
                onClick={() => setPicking(false)}
                className="fixed inset-0 z-50 grid place-items-end bg-ink/70 backdrop-blur-sm sm:place-items-center sm:p-4"
              >
                <div onClick={(ev) => ev.stopPropagation()} className="card-note w-full max-w-md p-5">
                  <p className="font-display text-xl">Añadir registro</p>
                  <div className="mt-4 grid gap-2">
                    {KINDS.map((k) => (
                      <button
                        key={k}
                        onClick={() => {
                          setPicking(false);
                          setEditing({ kind: k });
                        }}
                        className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-left text-[15px] font-bold"
                      >
                        <span
                          className={`grid size-8 place-items-center rounded-lg font-display text-sm ${KIND_ACCENT[k].tile}`}
                        >
                          {KIND_LABEL[k][0]}
                        </span>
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
