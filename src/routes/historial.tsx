import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { PageShell } from "@/components/PageShell";
import { useAllLogs } from "@/hooks/useAllLogs";
import { useAuth } from "@/hooks/useAuth";
import { KIND_ACCENT, KIND_LABEL, formatDay, formatTime, type LogKind } from "@/lib/logs";

export const Route = createFileRoute("/historial")({
  head: () => ({
    meta: [
      { title: "Historial de registros · ContiGO" },
      {
        name: "description",
        content:
          "Consulta el historial completo de registros con fecha, hora y categoría, filtrando por persona y por periodo de tiempo.",
      },
      { property: "og:title", content: "Historial de registros · ContiGO" },
      {
        property: "og:description",
        content: "Todos los registros de descanso, comida, esfínteres, medicación y crisis con fecha y hora.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

const PERIODS: { key: string; label: string; days: number | null }[] = [
  { key: "7", label: "7 días", days: 7 },
  { key: "30", label: "30 días", days: 30 },
  { key: "90", label: "3 meses", days: 90 },
  { key: "all", label: "Todo", days: null },
];

function HistoryPage() {
  const { user } = useAuth();
  const logs = useAllLogs(Boolean(user));
  const [person, setPerson] = useState("all");
  const [period, setPeriod] = useState("30");
  const [kind, setKind] = useState<"all" | LogKind>("all");

  return (
    <PageShell>
      {({ patients }) => {
        const names = new Map(patients.map((p) => [p.id, p.first_name]));
        const days = PERIODS.find((p) => p.key === period)?.days ?? null;
        const since = days ? Date.now() - days * 86400000 : null;

        const rows = (logs.data ?? []).filter((e) => {
          if (person !== "all" && e.patientId !== person) return false;
          if (kind !== "all" && e.kind !== kind) return false;
          if (since && new Date(e.at).getTime() < since) return false;
          return true;
        });

        const groups = new Map<string, typeof rows>();
        for (const e of rows) {
          const day = e.at.slice(0, 10);
          groups.set(day, [...(groups.get(day) ?? []), e]);
        }

        return (
          <>
            <h1 className="text-2xl sm:text-3xl">Historial</h1>
            <p className="mt-1 text-[15px] text-ink-soft">
              {rows.length} registro{rows.length === 1 ? "" : "s"} en el periodo elegido
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Persona
                </span>
                <select
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                  className="rounded-xl border-2 border-ink/10 bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                >
                  <option value="all">Todas</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Periodo
                </span>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="rounded-xl border-2 border-ink/10 bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                >
                  {PERIODS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {(["all", "ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION"] as const).map((k) => {
                const on = kind === k;
                return (
                  <button
                    key={k}
                    onClick={() => setKind(k)}
                    aria-pressed={on}
                    className={on ? "chip-filter-active" : "chip-filter"}
                  >
                    {k === "all" ? "Todo" : KIND_LABEL[k]}
                  </button>
                );
              })}
            </div>

            {logs.isLoading && <div className="card-note mt-4 h-32 animate-pulse" />}

            {!logs.isLoading && rows.length === 0 && (
              <p className="card-note mt-4 p-5 text-[15px] text-ink-soft">
                No hay registros con estos filtros.
              </p>
            )}

            <div className="mt-4 grid gap-3">
              {[...groups.entries()].map(([day, list]) => (
                <div key={day} className="card-note p-3.5">
                  <p className="text-[15px] font-extrabold">{formatDay(`${day}T12:00:00.000Z`)}</p>
                  <div className="mt-2 space-y-2">
                    {list.map((e) => (
                      <div
                        key={e.id}
                        className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-xl border-2 border-ink/10 bg-canvas p-2.5"
                      >
                        <span
                          className={`grid size-9 place-items-center rounded-xl font-display text-sm font-semibold ${KIND_ACCENT[e.kind].tile}`}
                        >
                          {KIND_LABEL[e.kind][0]}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                          <p className="truncate text-[13px] text-ink-soft">
                            {names.get(e.patientId) ?? "Sin nombre"} · {KIND_LABEL[e.kind]} ·{" "}
                            {formatTime(e.at)} · {e.subtitle}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      }}
    </PageShell>
  );
}
