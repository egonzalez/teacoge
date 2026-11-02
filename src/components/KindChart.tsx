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

import { KIND_LABEL, type LogKind, type TimelineEntry } from "@/lib/logs";

type SeriesPoint = { day: string; label: string; total: number; count?: number };

function dayLabel(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
  });
}

function toSeries(byDay: Map<string, number>, round?: (n: number) => number): SeriesPoint[] {
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([day, total]) => ({ day, label: dayLabel(day), total: round ? round(total) : total }));
}

function crisisSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const sumByDay = new Map<string, number>();
  const countByDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "ABC") continue;
    const day = e.at.slice(0, 10);
    const raw = e.row["intensity"];
    sumByDay.set(day, (sumByDay.get(day) ?? 0) + (typeof raw === "number" ? raw : 0));
    countByDay.set(day, (countByDay.get(day) ?? 0) + 1);
  }
  return [...sumByDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([day, total]) => ({
      day,
      label: dayLabel(day),
      total,
      count: countByDay.get(day) ?? 0,
    }));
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

function periodDurationSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "PERIOD") continue;
    const start = e.row["period_start"];
    const end = e.row["period_end"];
    if (typeof start !== "string" || typeof end !== "string") continue;
    const hours = (new Date(end).getTime() - new Date(start).getTime()) / 3600000;
    if (hours < 0) continue;
    byDay.set(start.slice(0, 10), hours);
  }
  return toSeries(byDay, (n) => Number(n.toFixed(1)));
}

function feverSeries(entries: TimelineEntry[]): SeriesPoint[] {
  const byDay = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== "HEALTH") continue;
    const fever = e.row["fever"];
    const value = typeof fever === "number" ? fever : Number(fever);
    if (!Number.isFinite(value) || value <= 0) continue;
    const day = e.at.slice(0, 10);
    byDay.set(day, Math.max(byDay.get(day) ?? 0, value));
  }
  return toSeries(byDay, (n) => Number(n.toFixed(1)));
}

export const CHARTS: Record<
  LogKind,
  { series: (e: TimelineEntry[]) => SeriesPoint[]; unit: string; desc: string; type: "line" | "bar" }
> = {
  ABC: {
    series: crisisSeries,
    unit: "Intensidad total",
    desc: "Suma de la intensidad de las conductas de cada día.",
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
  PERIOD: {
    series: periodDurationSeries,
    unit: "Horas",
    desc: "Duración registrada de la menstruación.",
    type: "line",
  },
  HEALTH: {
    series: feverSeries,
    unit: "ºC",
    desc: "Fiebre máxima registrada cada día.",
    type: "line",
  },
  ILLNESS: {
    series: (e) => countSeries(e, "ILLNESS"),
    unit: "Registros",
    desc: "Número de enfermedades registradas por día de inicio.",
    type: "bar",
  },
  PICTOGRAM: {
    series: (e) => countSeries(e, "PICTOGRAM"),
    unit: "Selecciones",
    desc: "Número de pictogramas seleccionados por día.",
    type: "bar",
  },
};

export function KindChart({
  kind,
  entries,
  onSelectDay,
}: {
  kind: LogKind;
  entries: TimelineEntry[];
  onSelectDay?: (day: string) => void;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const chart = CHARTS[kind];
  const data = chart.series(entries);

  const handlePoint = (payload: unknown) => {
    const day = (payload as { activePayload?: { payload?: SeriesPoint }[] })?.activePayload?.[0]
      ?.payload?.day;
    if (day) onSelectDay?.(day);
  };

  if (data.length === 0) {
    return (
      <p className="mt-2 text-[13px] text-ink-soft">
        Todavía no hay datos de {KIND_LABEL[kind].toLowerCase()} para el gráfico.
      </p>
    );
  }

  const isCrisis = kind === "ABC";

  const crisisTooltip = (props: {
    active?: boolean | undefined;
    payload?: { payload?: SeriesPoint }[] | undefined;
  }): React.ReactNode => {
    if (!props.active || !props.payload || !props.payload.length) return null;
    const p = props.payload[0]?.payload;
    if (!p) return null;
    return (
      <div className="rounded-lg border border-white/10 bg-slate-900/95 px-3 py-2 text-[12px] text-white shadow-lg">
        <div className="font-semibold">{`Día ${p.label}`}</div>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--color-coral,#e0584f)]" />
          <span>{`Intensidad total: ${p.total}`}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
          <span>{`Conductas: ${p.count ?? 0}`}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="mt-2">
      <p className="text-[13px] text-ink-soft">
        {chart.desc} Pulsa un día para ver sus registros.
      </p>
      <div className="mt-2 h-64 w-full">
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
                {isCrisis ? (
                  <Tooltip content={crisisTooltip} />
                ) : (
                  <Tooltip
                    formatter={(value: number) => [`${value}`, chart.unit]}
                    labelFormatter={(label: string) => `Día ${label}`}
                  />
                )}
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
                {isCrisis ? (
                  <Tooltip content={crisisTooltip} />
                ) : (
                  <Tooltip
                    formatter={(value: number) => [`${value}`, chart.unit]}
                    labelFormatter={(label: string) => `Día ${label}`}
                  />
                )}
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
  );
}
