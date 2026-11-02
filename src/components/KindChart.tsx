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
  if (kind === "PERIOD") return <PeriodChart entries={entries} onSelectDay={onSelectDay} />;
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

const MOOD_EMOJI: Record<string, string> = {
  Tranquila: "😌",
  Contenta: "😊",
  Triste: "😢",
  Irritable: "😠",
  Ansiosa: "😟",
  Cansada: "😴",
};
const FLOW_CLASS: Record<string, string> = {
  LIGHT: "bg-berry/25",
  MEDIUM: "bg-berry/55",
  HEAVY: "bg-berry text-card",
};
const FLOW_TEXT: Record<string, string> = { LIGHT: "Leve", MEDIUM: "Moderado", HEAVY: "Abundante" };

function PeriodChart({
  entries,
  onSelectDay,
}: {
  entries: TimelineEntry[];
  onSelectDay?: ((day: string) => void) | undefined;
}) {
  const periods = entries
    .filter((e) => e.kind === "PERIOD" && typeof e.row["period_start"] === "string")
    .map((e) => {
      const start = new Date(String(e.row["period_start"]));
      const endRaw = typeof e.row["period_end"] === "string" ? new Date(String(e.row["period_end"])) : null;
      const limit = new Date(start.getTime() + 14 * 86400000);
      const today = new Date();
      const end = endRaw ?? (today < limit ? today : limit);
      const days: string[] = [];
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12);
      const last = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 12);
      while (d <= last && days.length < 31) {
        days.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
        d.setDate(d.getDate() + 1);
      }
      return {
        id: e.id,
        days,
        ended: Boolean(endRaw),
        flow: String(e.row["flow"] ?? ""),
        mood: String(e.row["mood"] ?? ""),
        pain: e.row["pain"],
      };
    })
    .sort((a, b) => (a.days[0]! < b.days[0]! ? 1 : -1));

  if (periods.length === 0)
    return <p className="mt-2 text-[13px] text-ink-soft">Todavía no hay datos de menstruación para el gráfico.</p>;

  return (
    <div className="mt-2 space-y-3">
      <p className="text-[13px] text-ink-soft">Cada casilla es un día de menstruación. Pulsa un día para ver sus registros.</p>
      <div className="flex flex-wrap gap-3 text-[11px] font-bold text-ink-soft">
        <span className="flex items-center gap-1"><span className="size-3 rounded ring-2 ring-mint" /> Inicio</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded ring-2 ring-sky" /> Final</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded bg-berry/25" /> Leve</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded bg-berry/55" /> Moderado</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded bg-berry" /> Abundante</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded border border-dashed border-border" /> Sin indicar</span>
      </div>
      {periods.map((p) => (
        <div key={p.id} className="rounded-2xl bg-cream p-2">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[12px] font-bold">
            <span>{dayLabel(p.days[0]!)}{p.ended ? ` – ${dayLabel(p.days[p.days.length - 1]!)}` : " · en curso"}</span>
            <span className="text-ink-soft">{p.days.length} días</span>
            {FLOW_TEXT[p.flow] && <span className="text-ink-soft">· {FLOW_TEXT[p.flow]}</span>}
            {p.mood && <span>· {MOOD_EMOJI[p.mood] ?? ""} {p.mood}</span>}
            {typeof p.pain === "number" && <span className="text-ink-soft">· dolor {p.pain}/5</span>}
          </div>
          <div className="flex gap-1 overflow-x-auto pb-1">
            {p.days.map((day, i) => {
              const isStart = i === 0;
              const isEnd = p.ended && i === p.days.length - 1;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => onSelectDay?.(day)}
                  title={`${dayLabel(day)}${isStart ? " · Inicio" : ""}${isEnd ? " · Final" : ""}${FLOW_TEXT[p.flow] ? ` · ${FLOW_TEXT[p.flow]}` : ""}${p.mood ? ` · ${p.mood}` : ""}`}
                  className={`flex w-11 shrink-0 flex-col items-center rounded-lg py-1 text-[11px] font-bold ${
                    FLOW_CLASS[p.flow] ?? "border border-dashed border-border"
                  } ${isStart ? "ring-2 ring-mint" : isEnd ? "ring-2 ring-sky" : ""}`}
                >
                  <span>{dayLabel(day)}</span>
                  <span className="text-[13px] leading-tight">{p.mood ? (MOOD_EMOJI[p.mood] ?? "•") : ""}</span>
                  <span className="text-[9px] uppercase">{isStart ? "Inicio" : isEnd ? "Final" : ""}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
