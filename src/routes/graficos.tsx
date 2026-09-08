import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
import {
  KIND_ACCENT,
  KIND_LABEL,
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

function dayLabel(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
  });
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
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-30)
    .map(([day, total]) => ({ day, label: dayLabel(day), total }));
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
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-30)
    .map(([day, total]) => ({
      day,
      label: dayLabel(day),
      total: Number(total.toFixed(1)),
    }));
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
    .slice(-30)
    .map(([day, sum]) => ({
      day,
      label: dayLabel(day),
      total: Math.round((sum / (countByDay.get(day) || 1)) * 10) / 10,
    }));
}

function sphincterSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "SPHINCTER") continue;
    const day = e.at.slice(0, 10);
    const init = e.row["initiative"];
    // accidents count as "escape" — count accidents per day
    if (typeof init === "string" && init === "ACCIDENT") {
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
    } else {
      // count successful toilet/potty as positive (use +0 weight but show count)
    }
    byDay.set(day, (byDay.get(day) ?? 0) + 0);
  }
  // Count total registers per day instead, to show activity
  const countByDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "SPHINCTER") continue;
    const day = e.at.slice(0, 10);
    countByDay.set(day, (countByDay.get(day) ?? 0) + 1);
  }
  return [...countByDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-30)
    .map(([day, total]) => ({ day, label: dayLabel(day), total }));
}

function medicationSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "MEDICATION") continue;
    const day = e.at.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-30)
    .map(([day, total]) => ({ day, label: dayLabel(day), total }));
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
    series: sphincterSeries,
    unit: "Registros",
    desc: "Número de registros de esfínteres por día.",
    type: "bar",
  },
  MEDICATION: {
    series: medicationSeries,
    unit: "Registros",
    desc: "Número de registros de medicación por día.",
    type: "line",
  },
};

const KINDS: LogKind[] = ["ABC", "SLEEP", "MEAL", "SPHINCTER", "MEDICATION"];

function ChartsPage() {
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<LogKind>("ABC");
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <AppShell>
      {({ patient, logs, loading }) => {
        const entries = logs?.entries ?? [];
        const chart = CHARTS[selected];
        const data = chart.series(entries);

        return (
          <>
            <h1 className="text-2xl sm:text-3xl">Gráficos</h1>
            <p className="mt-1 text-[15px] text-ink-soft">{patient.first_name}</p>

            <div className="mt-4 relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="card-note flex w-full items-center gap-2.5 p-3 text-left"
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
              >
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[selected].tile}`}
                >
                  {KIND_LABEL[selected][0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-extrabold leading-tight">
                    {KIND_LABEL[selected]}
                  </p>
                  <p className="text-[12px] text-ink-soft">{chart.desc}</p>
                </div>
                <span className="text-[13px] font-semibold text-ink-soft">
                  {menuOpen ? "▲" : "▼"}
                </span>
              </button>

              {menuOpen && (
                <div className="card-note absolute z-20 mt-1 w-full p-1.5 shadow-lg">
                  {KINDS.map((kind) => {
                    const active = kind === selected;
                    return (
                      <button
                        key={kind}
                        onClick={() => {
                          setSelected(kind);
                          setMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-md p-2 text-left ${
                          active ? "bg-cream" : ""
                        }`}
                      >
                        <span
                          className={`grid size-7 shrink-0 place-items-center rounded-md font-display text-xs font-semibold ${KIND_ACCENT[kind].tile}`}
                        >
                          {KIND_LABEL[kind][0]}
                        </span>
                        <span className="text-[14px] font-bold">{KIND_LABEL[kind]}</span>
                        {active && <span className="ml-auto text-[12px] text-ink-soft">●</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {loading && <div className="card-note mt-3 h-56 animate-pulse" />}

            {!loading && data.length === 0 && (
              <p className="card-note mt-3 p-5 text-[15px] text-ink-soft">
                Todavía no hay registros de {KIND_LABEL[selected].toLowerCase()} para
                mostrar el gráfico.
              </p>
            )}

            {!loading && data.length > 0 && (
              <div className="card-note mt-3 p-3.5">
                <p className="text-[17px] font-extrabold">
                  {KIND_LABEL[selected]} por día
                </p>
                <p className="text-[13px] text-ink-soft">{chart.desc}</p>
                <div className="mt-3 h-64 w-full">
                  {ready && (
                    <ResponsiveContainer width="100%" height="100%">
                      {chart.type === "line" ? (
                        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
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
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      ) : (
                        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                          <CartesianGrid strokeDasharray="4 4" stroke="currentColor" opacity={0.15} />
                          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip
                            formatter={(value: number) => [`${value}`, chart.unit]}
                            labelFormatter={(label: string) => `Día ${label}`}
                          />
                          <Bar dataKey="total" fill="var(--color-coral, #e0584f)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            )}
          </>
        );
      }}
    </AppShell>
  );
}
