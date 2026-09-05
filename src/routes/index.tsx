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
            <p className="text-xs font-bold tracking-[0.2em] text-coral uppercase">Registros</p>
            <h1 className="mt-1 text-2xl text-balance sm:text-3xl">
              Día de {patient.first_name}
              {patient.birth_date ? `, ${ageOf(patient.birth_date)} años` : ""}
            </h1>
            <p className="mt-1 text-[15px] text-ink-soft">
              {entries[0] ? formatDay(entries[0].at) : formatDay(new Date().toISOString())}
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-xl border-2 border-ink/10 bg-cream px-3 py-3">
              <Search className="size-4 shrink-0 text-ink-soft" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Buscar: descanso, crisis, medicación…"
                className="w-full min-w-0 bg-transparent text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft"
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {FILTERS.map((f) => {
                const on = filter === f.key;
                return (
                  <div
                    key={f.key}
                    className={`flex items-stretch gap-2 rounded-2xl border-4 p-1.5 ${
                      on ? "border-coral bg-coral/20" : "border-ink/20 bg-cream"
                    }`}
                  >
                    <button
                      onClick={() => setFilter(f.key)}
                      aria-pressed={on}
                      className="min-w-0 flex-1 rounded-xl px-2 py-3 text-left text-[17px] leading-tight font-extrabold sm:text-lg"
                    >
                      {f.label}
                    </button>
                    {f.kinds && (
                      <button
                        onClick={() => setEditing({ kind: f.kinds![0]! })}
                        aria-label={`Añadir a mano un registro de ${f.label}`}
                        title={`Añadir a mano un registro de ${f.label}`}
                        className="grid size-12 shrink-0 place-items-center rounded-xl border-2 border-ink/20 bg-coral text-ink"
                      >
                        <Plus className="size-6" strokeWidth={3} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <DaySummary entries={entries} />

            <div className="mt-6 space-y-4">
              {loading && <div className="card-note h-20 animate-pulse" />}
              {!loading &&
                KINDS.filter((k) => !active?.kinds || active.kinds.includes(k))
                  .map((k) => ({ kind: k, items: filtered.filter((e) => e.kind === k) }))
                  .map(({ kind, items }) => {
                    const accent = KIND_ACCENT[kind];
                    return (
                      <div key={kind} className="card-note p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`grid size-9 place-items-center rounded-xl font-display text-sm font-semibold ${accent.tile}`}
                            >
                              {KIND_LABEL[kind][0]}
                            </span>
                            <p className="text-lg font-extrabold">{KIND_LABEL[kind]}</p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-[14px] font-bold ${accent.chip}`}>
                            {items.length}
                          </span>
                        </div>

                        {items.length > 0 && (
                          <div className="mt-3 space-y-2.5">
                            {items.map((e) => (
                              <div
                                key={e.id}
                                className="rounded-xl border-2 border-ink/10 bg-canvas p-3"
                              >
                                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[17px] font-bold">{e.title}</p>
                                    <p className="truncate text-[14px] text-ink-soft">
                                      {formatTime(e.at)} · {e.subtitle}
                                    </p>
                                  </div>
                                  <button
                                    onClick={() => setEditing({ kind: e.kind, entry: e })}
                                    aria-label={`Editar registro de ${KIND_LABEL[e.kind]}`}
                                    className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
                                  >
                                    <Pencil className="size-4" />
                                  </button>
                                </div>

                                {e.abc && (
                                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                                    {[
                                      ["Antecedentes", e.abc.antecedent],
                                      ["Desencadenantes", e.abc.triggers],
                                      ["Consecuencia", e.abc.consequence],
                                      ["Regulación", e.abc.regulation],
                                    ].map(([label, value]) => (
                                      <div key={label} className="rounded-xl bg-cream p-2">
                                        <p className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                                          {label}
                                        </p>
                                        <p className="mt-0.5 text-[14px] font-bold">{value || "—"}</p>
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
      label: "Comida",
      value: count("MEAL") ? `${count("MEAL")} registradas` : "",
      tone: "bg-butter/20 text-butter-ink",
    },
    { label: "Esfínteres", value: count("SPHINCTER") ? `${count("SPHINCTER")} registros` : "", tone: "bg-sky/15 text-sky" },
    { label: "Medicación", value: count("MEDICATION") ? `${count("MEDICATION")} dosis` : "", tone: "bg-coral/15 text-coral" },
  ];

  return (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="card-note p-3">
          <p className="text-[13px] font-bold tracking-wide text-ink-soft uppercase">{c.label}</p>
          <span
            className={`mt-2 inline-block rounded-full px-3 py-1.5 text-[14px] font-bold ${c.tone}`}
          >
            {c.value}
          </span>
        </div>
      ))}
    </div>
  );
}
