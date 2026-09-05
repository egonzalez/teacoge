import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";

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
  const [editing, setEditing] = useState<{ kind: LogKind; entry?: TimelineEntry } | null>(null);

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

        return (
          <>
            <h1 className="text-2xl text-balance sm:text-3xl">
              Día de {patient.first_name}
              {patient.birth_date ? `, ${ageOf(patient.birth_date)} años` : ""}
            </h1>
            <p className="mt-1 text-[15px] text-ink-soft">
              {entries[0] ? formatDay(entries[0].at) : formatDay(new Date().toISOString())}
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
                    {f.kinds && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setEditing({ kind: f.kinds![0]! });
                        }}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter" || ev.key === " ") {
                            ev.preventDefault();
                            ev.stopPropagation();
                            setEditing({ kind: f.kinds![0]! });
                          }
                        }}
                        aria-label={`Añadir a mano un registro de ${f.label}`}
                        className="ml-1.5 grid size-5 place-items-center rounded-full bg-coral text-ink"
                      >
                        <Plus className="size-3.5" strokeWidth={3} />
                      </span>
                    )}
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

            <div className="mt-4 space-y-3">
              {loading && <div className="card-note h-16 animate-pulse" />}
              {!loading &&
                KINDS.filter((k) => !active?.kinds || active.kinds.includes(k))
                  .map((k) => ({ kind: k, items: filtered.filter((e) => e.kind === k) }))
                  .map(({ kind, items }) => {
                    const accent = KIND_ACCENT[kind];
                    return (
                      <div key={kind} className="card-note p-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`grid size-9 place-items-center rounded-xl font-display text-sm font-semibold ${accent.tile}`}
                          >
                            {KIND_LABEL[kind][0]}
                          </span>
                          <p className="flex-1 text-[17px] font-extrabold">{KIND_LABEL[kind]}</p>
                          <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${accent.chip}`}>
                            {items.length}
                          </span>
                        </div>

                        {items.length > 0 && (
                          <div className="mt-2.5 space-y-2">
                            {items.map((e) => (
                              <div
                                key={e.id}
                                className="rounded-xl border-2 border-ink/10 bg-canvas p-2.5"
                              >
                                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                                    <p className="truncate text-[13px] text-ink-soft">
                                      {formatTime(e.at)} · {e.subtitle}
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

                                {e.abc && (e.abc.antecedent || e.abc.triggers || e.abc.consequence || e.abc.regulation) && (
                                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                                    {[
                                      ["Ant.", e.abc.antecedent],
                                      ["Desc.", e.abc.triggers],
                                      ["Cons.", e.abc.consequence],
                                      ["Reg.", e.abc.regulation],
                                    ]
                                      .filter(([, v]) => v)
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
                        )}
                      </div>
                    );
                  })}
            </div>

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
