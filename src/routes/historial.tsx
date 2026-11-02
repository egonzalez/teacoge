import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { LineChart as ChartIcon, List } from "lucide-react";

import { KindChart } from "@/components/KindChart";
import { PageShell } from "@/components/PageShell";
import { useAllLogs } from "@/hooks/useAllLogs";
import { useAuth } from "@/hooks/useAuth";
import { useAppMode } from "@/hooks/useAppMode";
import { ALL_KINDS, KIND_ACCENT, KIND_LABEL, formatDay, formatTime, type LogKind } from "@/lib/logs";
import { LocationButton } from "@/components/LocationButton";
import { SpanishDateInput } from "@/components/SpanishDateTimeInput";

export const Route = createFileRoute("/historial")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Historial y gráficos · TEAcoge" },
      {
        name: "description",
        content:
          "Consulta el historial completo de registros con fecha, hora y categoría, y abre el gráfico de cada tipo de registro filtrando por persona y periodo.",
      },
      { property: "og:title", content: "Historial y gráficos · TEAcoge" },
      {
        property: "og:description",
        content:
          "Registros y gráficos de descanso, comida, esfínteres, medicación y conductas con fecha y hora.",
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
  { key: "custom", label: "Otro (elegir fechas)", days: null },
];

function HistoryPage() {
  const { therapistMode } = useAppMode();
  const KINDS: LogKind[] = therapistMode ? ["ABC"] : [...ALL_KINDS, "ILLNESS"];
  const { user } = useAuth();
  const logs = useAllLogs(Boolean(user));
  const [person, setPerson] = useState("all");
  const [period, setPeriod] = useState("30");
  const [openKind, setOpenKind] = useState<LogKind | null>(null);
  const [view, setView] = useState<"list" | "chart">("list");
  const [day, setDay] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const open = (kind: LogKind, mode: "list" | "chart") => {
    setDay(null);
    if (openKind === kind && view === mode) {
      setOpenKind(null);
      return;
    }
    setOpenKind(kind);
    setView(mode);
  };

  return (
    <PageShell>
      {({ patients }) => {
        const names = new Map(patients.map((p) => [p.id, p.first_name]));
        const custom = period === "custom";
        const days = PERIODS.find((p) => p.key === period)?.days ?? null;
        const since = days ? Date.now() - days * 86400000 : null;

        const rows = (logs.data ?? []).filter((e) => {
          if (therapistMode && e.kind !== "ABC") return false;
          if (person !== "all" && e.patientId !== person) return false;
          if (custom) {
            const d = e.at.slice(0, 10);
            if (from && d < from) return false;
            if (to && d > to) return false;
            return true;
          }
          if (since && new Date(e.at).getTime() < since) return false;
          return true;
        });

        const kindRows = openKind ? rows.filter((e) => e.kind === openKind) : [];
        const listRows = day ? kindRows.filter((e) => e.at.slice(0, 10) === day) : kindRows;

        const groups = new Map<string, typeof rows>();
        for (const e of listRows) {
          const key = e.at.slice(0, 10);
          groups.set(key, [...(groups.get(key) ?? []), e]);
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
                  className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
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
                  onChange={(e) => {
                    setPeriod(e.target.value);
                    setDay(null);
                  }}
                  className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                >
                  {PERIODS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              {custom && (
                <>
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Desde
                    </span>
                    <SpanishDateInput
                      value={from}
                      onChange={(value) => {
                        setFrom(value);
                        setDay(null);
                      }}
                      className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Hasta
                    </span>
                    <SpanishDateInput
                      value={to}
                      onChange={(value) => {
                        setTo(value);
                        setDay(null);
                      }}
                      className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                    />
                  </label>
                </>
              )}
            </div>


            {logs.isLoading && <div className="card-note mt-4 h-32 animate-pulse" />}

            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {KINDS.map((kind) => {
                const count = rows.filter((e) => e.kind === kind).length;
                const active = openKind === kind;
                return (
                  <div
                    key={kind}
                    className={`card-note flex items-center gap-2 p-2 ${active ? "ring-2 ring-coral" : ""}`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[kind].tile}`}
                    >
                      {KIND_LABEL[kind][0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[14px] font-extrabold leading-tight">
                        {KIND_LABEL[kind]}
                      </p>
                      <p className="text-[12px] text-ink-soft">{count} reg.</p>
                    </div>
                    <button
                      onClick={() => open(kind, "list")}
                      aria-label={`Ver registros de ${KIND_LABEL[kind]}`}
                      className={`grid size-8 shrink-0 place-items-center rounded-md ${active && view === "list" ? "bg-coral text-coral-ink" : "bg-cream"}`}
                    >
                      <List className="size-4" />
                    </button>
                    <button
                      onClick={() => open(kind, "chart")}
                      aria-label={`Ver gráfico de ${KIND_LABEL[kind]}`}
                      className={`grid size-8 shrink-0 place-items-center rounded-md ${active && view === "chart" ? "bg-coral text-coral-ink" : "bg-cream"}`}
                    >
                      <ChartIcon className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {openKind && (
              <div className="card-note mt-3 p-3.5">
                <p className="text-[15px] font-extrabold">
                  {KIND_LABEL[openKind]} · {view === "chart" ? "gráfico" : "registros"}
                </p>

                {view === "chart" && (
                  <KindChart
                    kind={openKind}
                    entries={kindRows}
                    onSelectDay={(d) => {
                      setDay(d);
                      setView("list");
                    }}
                  />
                )}

                {view === "list" && (
                  <>
                    {day && (
                      <button
                        onClick={() => setDay(null)}
                        className="mt-1 text-[13px] font-bold text-coral underline"
                      >
                        Ver todos los días
                      </button>
                    )}
                    {listRows.length === 0 ? (
                      <p className="mt-2 text-[13px] text-ink-soft">
                        No hay registros con estos filtros.
                      </p>
                    ) : (
                      <div className="mt-2 grid gap-3">
                        {[...groups.entries()].map(([d, list]) => (
                          <div key={d}>
                            <p className="text-[14px] font-extrabold">
                              {formatDay(`${d}T12:00:00.000Z`)}
                            </p>
                            <div className="mt-1.5 space-y-2">
                              {list.map((e) => (
                                <div
                                  key={e.id}
                                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-md bg-canvas p-2.5"
                                >
                                  <span
                                    className={`grid size-9 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[e.kind].tile}`}
                                  >
                                    {KIND_LABEL[e.kind][0]}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                                    <p className="break-words text-[13px] text-ink-soft">
                                      {names.get(e.patientId) ?? "Sin nombre"} · {formatTime(e.at)} ·{" "}
                                      {e.subtitle}
                                    </p>
                                   </div>
                                   <LocationButton row={e.row} />
                                 </div>
                               ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {!openKind && !logs.isLoading && (
              <p className="card-note mt-3 p-5 text-[15px] text-ink-soft">
                Elige una tarjeta para ver sus registros ampliados o su gráfico.
              </p>
            )}
          </>
        );
      }}
    </PageShell>
  );
}
