import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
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

function LogsPage() {
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<{ kind: LogKind; entry?: TimelineEntry } | null>(null);
  const [activeKind, setActiveKind] = useState<LogKind | null>(null);

  return (
    <AppShell>
      {({ patient, logs, loading }) => {
        const entries = logs?.entries ?? [];
        const filtered = entries.filter((e) => {
          const text = `${e.title} ${e.subtitle} ${e.keywords}`.toLowerCase();
          return !term.trim() || text.includes(term.trim().toLowerCase());
        });

        return (
          <>
            <h1 className="text-2xl text-balance sm:text-3xl">{patient.first_name}</h1>
            <p className="mt-1 text-[15px] text-ink-soft">
              {filtered.length} registro{filtered.length === 1 ? "" : "s"}
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-md bg-cream px-3 py-2.5">
              <Search className="size-4 shrink-0 text-ink-soft" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Buscar registro…"
                className="w-full min-w-0 bg-transparent text-[16px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft"
              />
            </div>

            {loading && <div className="card-note mt-4 h-32 animate-pulse" />}

            {KINDS.map((kind) => {
              const list = filtered
                .filter((e) => e.kind === kind)
                .sort((a, b) => (a.at < b.at ? 1 : -1));
              return {
                kind,
                list,
                count: list.length,
              };
            }).map(({ kind, list, count }) => null)}

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {KINDS.map((kind) => {
                const count = filtered.filter((e) => e.kind === kind).length;
                const active = open === kind;
                return (
                  <button
                    key={kind}
                    onClick={() => setOpen(active ? null : kind)}
                    className={`card-note flex items-center gap-2 p-2 text-left transition ${active ? "ring-2 ring-coral" : ""}`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[kind].tile}`}
                    >
                      {KIND_LABEL[kind][0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-extrabold leading-tight">
                        {KIND_LABEL[kind]}
                      </p>
                      <p className="text-[12px] text-ink-soft">
                        {count} reg.
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {open && (() => {
              const list = filtered
                .filter((e) => e.kind === open)
                .sort((a, b) => (a.at < b.at ? 1 : -1));
              return (
                <div className="card-note mt-3 p-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[open].tile}`}
                    >
                      {KIND_LABEL[open][0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-extrabold leading-tight">
                        {KIND_LABEL[open]}
                      </p>
                      <p className="text-[12px] text-ink-soft">
                        {list.length} registro{list.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <button
                      onClick={() => setEditing({ kind: open })}
                      aria-label={`Añadir registro de ${KIND_LABEL[open]}`}
                      className="grid size-8 shrink-0 place-items-center rounded-md bg-coral text-coral-ink"
                    >
                      <Plus className="size-4.5" strokeWidth={3} />
                    </button>
                  </div>

                  {list.length === 0 ? (
                    <p className="mt-2 text-[13px] text-ink-soft">
                      Aún no hay registros de {KIND_LABEL[open].toLowerCase()}.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {list.map((e) => (
                        <div
                          key={e.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-canvas p-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                            <p className="truncate text-[13px] text-ink-soft">
                              {formatDay(e.at)} · {formatTime(e.at)} · {e.subtitle}
                            </p>
                          </div>
                          <button
                            onClick={() => setEditing({ kind: e.kind, entry: e })}
                            aria-label={`Editar registro de ${KIND_LABEL[e.kind]}`}
                            className="grid size-8 shrink-0 place-items-center rounded-md bg-cream"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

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
