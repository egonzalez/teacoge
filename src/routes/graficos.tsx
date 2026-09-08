import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import {
  Bar,
  BarChart,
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

export const Route = createFileRoute("/graficos")({
  head: () => ({
    meta: [
      { title: "Gráficos · ContiGO" },
      {
        name: "description",
        content:
          "Gráficos por tipo de registro: crisis, descanso, comida, esfínteres y medicación para la persona acompañada.",
      },
      { property: "og:title", content: "Gráficos · ContiGO" },
      {
        property: "og:description",
        content: "Evolución diaria de cada tipo de registro en ContiGO.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChartsPage,
});

type SeriesPoint = { day: string; label: string; total: number };

const PERIODS: { key: string; label: string; days: number | null }[] = [
  { key: "7", label: "7 días", days: 7 },
  { key: "30", label: "30 días", days: 30 },
  { key: "90", label: "3 meses", days: 90 },
  { key: "all", label: "Todo", days: null },
];

function dayLabel(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
  });
}

function toSeries(byDay: Map<string, number>, round?: (n: number) => number): SeriesPoint[] {
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([day, total]) => ({
      day,
      label: dayLabel(day),
      total: round ? round(total) : total,
    }));
}

function crisisSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "ABC") continue;
    const day = e.at.slice(0, 10);
    const raw = e.row["intensity"];
    const intensity = typeof raw === "number" ? raw : 0;
    byDay.set(day, (byDay.get(day) ?? 0) + intensity);
  }
  return toSeries(byDay);
}

function sleepSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "SLEEP") continue;
    const start = e.row["sleep_start"];
    const end = e.row["sleep_end"];
    if (typeof start !== "string" || typeof end !== "string") continue;
    const hours = (new Date(end).getTime() - new Date(start).getTime()) / 3600000;
    if (hours < 0 || hours > 24) continue;
    const day = (end || start).slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + hours);
  }
  return toSeries(byDay, (n) => Number(n.toFixed(1)));
}

function mealSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const sumByDay = new Map<string, number>();
  const countByDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "MEAL") continue;
    const pct = e.row["amount_eaten_percentage"];
    if (typeof pct !== "number") continue;
    const day = e.at.slice(0, 10);
    sumByDay.set(day, (sumByDay.get(day) ?? 0) + pct);
    countByDay.set(day, (countByDay.get(day) ?? 0) + 1);
  }
  return [...sumByDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([day, sum]) => ({
      day,
      label: dayLabel(day),
      total: Math.round((sum / (countByDay.get(day) || 1)) * 10) / 10,
    }));
}

function countSeries(entries: TimelineEntry[], kind: LogKind): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== kind) continue;
    const day = e.at.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return toSeries(byDay);
}

const CHARTS: Record<
  LogKind,
  { series: (e: TimelineEntry[]) => SeriesPoint[]; unit: string; desc: string; type: "line" | "bar" }
> = {
  ABC: {
    series: crisisSeries,
    unit: "Intensidad total",
    desc: "Suma de la intensidad de las crisis de cada día.",
    type: "line",
  },
  SLEEP: {
    series: sleepSeries,
    unit: "Horas",
    desc: "Horas totales de descanso por día.",
    type: "line",
  },
  MEAL: {
    series: mealSeries,
    unit: "% comido",
    desc: "Porcentaje medio de comida ingerida por día.",
    type: "bar",
  },
  SPHINCTER: {
    series: (e) => countSeries(e, "SPHINCTER"),
    unit: "Registros",
    desc: "Número de registros de esfínteres por día.",
    type: "bar",
  },
  MEDICATION: {
    series: (e) => countSeries(e, "MEDICATION"),
    unit: "Registros",
    desc: "Número de registros de medicación por día.",
    type: "line",
  },
};

const KINDS: LogKind[] = ["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION"];

function ChartsPage() {
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<LogKind>("ABC");
  const [period, setPeriod] = useState("30");
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ kind: LogKind; entry?: TimelineEntry } | null>(null);
  useEffect(() => setReady(true), []);

  return (
    <AppShell>
      {({ patient, logs, loading }) => {
        const days = PERIODS.find((p) => p.key === period)?.days ?? null;
        const since = days ? Date.now() - days * 86400000 : null;
        const entries = (logs?.entries ?? []).filter(
          (e) => !since || new Date(e.at).getTime() >= since,
        );
        const chart = CHARTS[selected];
        const data = chart.series(entries);
        const dayList = activeDay
          ? entries
              .filter((e) => e.kind === selected && e.at.slice(0, 10) === activeDay)
              .sort((a, b) => (a.at < b.at ? 1 : -1))
          : [];

        const handlePoint = (payload: unknown) => {
          const day = (payload as { activePayload?: { payload?: SeriesPoint }[] })
            ?.activePayload?.[0]?.payload?.day;
          if (day) setActiveDay((prev) => (prev === day ? null : day));
        };

        return (
          <>
            <h1 className="text-2xl sm:text-3xl">Gráficos</h1>
            <p className="mt-1 text-[15px] text-ink-soft">{patient.first_name}</p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Registro
                </span>
                <select
                  value={selected}
                  onChange={(e) => {
                    setSelected(e.target.value as LogKind);
                    setActiveDay(null);
                  }}
                  className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {KIND_LABEL[k]}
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
                    setActiveDay(null);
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
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {KINDS.map((k) => {
                const on = selected === k;
                return (
                  <button
                    key={k}
                    onClick={() => {
                      setSelected(k);
                      setActiveDay(null);
                    }}
                    aria-pressed={on}
                    className={on ? "chip-filter-active" : "chip-filter"}
                  >
                    {KIND_LABEL[k]}
                  </button>
                );
              })}
            </div>

            {loading && <div className="card-note mt-4 h-56 animate-pulse" />}

            {!loading && data.length === 0 && (
              <p className="card-note mt-4 p-5 text-[15px] text-ink-soft">
                Todavía no hay registros de {KIND_LABEL[selected].toLowerCase()} para
                mostrar el gráfico.
              </p>
            )}

            {!loading && data.length > 0 && (
              <div className="card-note mt-4 p-3.5">
                <p className="text-[15px] font-extrabold">{KIND_LABEL[selected]} por día</p>
                <p className="text-[13px] text-ink-soft">
                  {chart.desc} Pulsa un día para ver sus registros.
                </p>
                <div className="mt-3 h-64 w-full">
                  {ready && (
                    <ResponsiveContainer width="100%" height="100%">
                      {chart.type === "line" ? (
                        <LineChart
                          data={data}
                          margin={{ top: 8, right: 12, bottom: 4, left: -18 }}
                          onClick={handlePoint}
                        >
                          <CartesianGrid strokeDasharray="4 4" stroke="currentColor" opacity={0.15} />
                          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip
                            formatter={(value: number) => [`${value}`, chart.unit]}
                            labelFormatter={(label: string) => `Día ${label}`}
                          />
                          <Line
                            type="monotone"
                            dataKey="total"
                            stroke="var(--color-coral, #e0584f)"
                            strokeWidth={3}
                            dot={{ r: 4, cursor: "pointer" }}
                            activeDot={{ r: 6, cursor: "pointer" }}
                          />
                        </LineChart>
                      ) : (
                        <BarChart
                          data={data}
                          margin={{ top: 8, right: 12, bottom: 4, left: -18 }}
                          onClick={handlePoint}
                        >
                          <CartesianGrid strokeDasharray="4 4" stroke="currentColor" opacity={0.15} />
                          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip
                            formatter={(value: number) => [`${value}`, chart.unit]}
                            labelFormatter={(label: string) => `Día ${label}`}
                          />
                          <Bar
                            dataKey="total"
                            fill="var(--color-coral, #e0584f)"
                            radius={[4, 4, 0, 0]}
                            cursor="pointer"
                          />
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            )}

            {activeDay && (
              <div className="card-note mt-3 p-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[selected].tile}`}
                  >
                    {KIND_LABEL[selected][0]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-extrabold leading-tight">
                      {formatDay(`${activeDay}T12:00:00.000Z`)}
                    </p>
                    <p className="text-[12px] text-ink-soft">
                      {dayList.length} registro{dayList.length === 1 ? "" : "s"} de{" "}
                      {KIND_LABEL[selected].toLowerCase()}
                    </p>
                  </div>
                </div>

                {dayList.length === 0 ? (
                  <p className="mt-2 text-[13px] text-ink-soft">
                    No hay registros ese día.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {dayList.map((e) => (
                      <div
                        key={e.id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-canvas p-2.5"
                      >
                        <button
                          onClick={() => setEditing({ kind: e.kind, entry: e })}
                          className="min-w-0 text-left"
                        >
                          <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                          <p className="truncate text-[13px] text-ink-soft">
                            {formatTime(e.at)} · {e.subtitle}
                          </p>
                        </button>
                        <button
                          onClick={() => setEditing({ kind: e.kind, entry: e })}
                          aria-label={`Abrir registro de ${KIND_LABEL[e.kind]}`}
                          className="grid size-8 shrink-0 place-items-center rounded-md bg-cream"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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
