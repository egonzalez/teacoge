import { useEffect, useState } from "react";
import {
  Bar,
  ComposedChart,
  Legend,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Area,
  Customized,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { KIND_LABEL, periodCycles, type LogKind, type TimelineEntry } from "@/lib/logs";
import { behaviorChartSeries } from "@/lib/behaviorChart";
import { clinicalSeries, illnessChartEpisodes, periodChartEpisodes } from "@/lib/clinicalCharts";
import { ClinicalChart, ClinicalDot, ClinicalSingleFill, IllnessDateMarkers } from "@/components/ClinicalChart";
import { SPHINCTER_CHART_SERIES, sphincterChartKey, sphincterChartSeries, type SphincterChartKey, type SphincterChartPoint } from "@/lib/sphincterChart";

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

const crisisSeries = behaviorChartSeries;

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
  if (kind === "SPHINCTER") return <SphincterChart entries={entries} onSelectDay={onSelectDay} />;
  if (kind === "PERIOD" || kind === "ILLNESS") return <ClinicalChart kind={kind} entries={entries} onSelectDay={onSelectDay} />;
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
      <div className="rounded-lg border border-border bg-card px-3 py-2 text-[12px] text-ink shadow-lg">
        <div className="font-semibold">{`Día ${p.label}`}</div>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-behavior-level" />
          <span>{`Suma de niveles: ${p.total}`}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-behavior-count" />
          <span>{`Total de conductas: ${p.count ?? 0}`}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="mt-2">
      <p className="text-[13px] text-ink-soft">
        {isCrisis ? "Suma de niveles y total de conductas por día." : `${chart.desc} Pulsa un día para ver sus registros.`}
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
                  name={isCrisis ? "Suma de niveles" : chart.unit}
                  stroke={isCrisis ? "var(--color-behavior-level)" : "var(--color-coral)"}
                  strokeWidth={3}
                  dot={{ r: 4, cursor: "pointer" }}
                  activeDot={{ r: 6, cursor: "pointer" }}
                />
                {isCrisis && <Line isAnimationActive={false} type="monotone" dataKey="count" name="Total de conductas" stroke="var(--color-behavior-count)" strokeWidth={3} dot={{ r: 4, cursor: "pointer" }} activeDot={{ r: 6, cursor: "pointer" }} />}
                {isCrisis && <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value: string) => <span className="text-ink">{value}</span>} />}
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
const FLOW_LEVEL: Record<string, number> = { LIGHT: 1, MEDIUM: 2, HEAVY: 3 };
const FLOW_TEXT: Record<string, string> = { LIGHT: "Leve", MEDIUM: "Moderado", HEAVY: "Abundante" };
const PHASE_TEXT: Record<string, string> = { START: "Inicio", MIDDLE: "Día del medio", END: "Final" };
const PHASE_COLOR: Record<string, string> = {
  START: "var(--color-mint, #2fae7a)",
  MIDDLE: "var(--color-period-flow)",
  END: "var(--color-sky, #3a8fd8)",
};

type PeriodPoint = { day: string; label: string; level: number; phase: string; flow: string; mood: string };

function PeriodChart({
  entries,
  onSelectDay,
}: {
  entries: TimelineEntry[];
  onSelectDay?: ((day: string) => void) | undefined;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const data: PeriodPoint[] = entries
    .filter((e) => e.kind === "PERIOD" && e.at)
    .sort((a, b) => (a.at < b.at ? -1 : 1))
    .map((e) => {
      const flow = String(e.row["flow"] ?? "");
      return {
        day: e.at.slice(0, 10),
        label: dayLabel(e.at.slice(0, 10)),
        level: FLOW_LEVEL[flow] ?? 0,
        phase: String(e.row["phase"] ?? ""),
        flow,
        mood: String(e.row["mood"] ?? ""),
      };
    });

  if (data.length === 0)
    return <p className="mt-2 text-[13px] text-ink-soft">Todavía no hay datos de menstruación para el gráfico.</p>;

  const PhaseDot = (props: { cx?: number; cy?: number; payload?: PeriodPoint }) => {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined || !payload) return <g />;
    const color = PHASE_COLOR[payload.phase] ?? "var(--color-period-flow)";
    const big = payload.phase === "START" || payload.phase === "END";
    return (
      <g style={{ cursor: "pointer" }}>
        <circle cx={cx} cy={cy} r={big ? 8 : 5} fill={color} stroke="white" strokeWidth={2} />
        {payload.mood && MOOD_EMOJI[payload.mood] && (
          <text x={cx} y={cy - 14} textAnchor="middle" fontSize={14}>{MOOD_EMOJI[payload.mood]}</text>
        )}
      </g>
    );
  };

  const tooltip = (props: { active?: boolean | undefined; payload?: { payload?: PeriodPoint }[] | undefined }): React.ReactNode => {
    const p = props.active ? props.payload?.[0]?.payload : undefined;
    if (!p) return null;
    return (
      <div className="rounded-lg border border-border bg-card px-3 py-2 text-[12px] shadow-lg">
        <div className="font-semibold">{`Día ${p.label}`}</div>
        <div>{PHASE_TEXT[p.phase] ?? "Sin fase"}</div>
        <div>Sangrado: {FLOW_TEXT[p.flow] ?? "Sin indicar"}</div>
        {p.mood && <div>Ánimo: {MOOD_EMOJI[p.mood] ?? ""} {p.mood}</div>}
      </div>
    );
  };

  return (
    <div className="mt-2">
      <p className="text-[13px] text-ink-soft">Nivel de sangrado de cada registro, con la fase y el estado de ánimo. Pulsa un día para ver sus registros.</p>
      {periodCycles(entries).some((c) => c.daysSincePrevious != null) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {periodCycles(entries)
            .filter((c) => c.daysSincePrevious != null)
            .map((c) => (
              <span key={c.at} className="rounded-full bg-cream px-2.5 py-1 text-[12px] font-bold">
                {new Date(c.at).toLocaleDateString("es-ES")}: {c.daysSincePrevious} días desde la anterior
              </span>
            ))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-bold text-ink-soft">
        <span className="flex items-center gap-1"><span className="size-3 rounded-full bg-mint" /> Inicio</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded-full bg-period-flow" /> Día del medio</span>
        <span className="flex items-center gap-1"><span className="size-3 rounded-full bg-sky" /> Final</span>
      </div>
      <div className="mt-2 h-64 w-full">
        {ready && (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 24, right: 16, bottom: 4, left: 4 }}
              onClick={(payload: unknown) => {
                const day = (payload as { activePayload?: { payload?: PeriodPoint }[] })?.activePayload?.[0]?.payload?.day;
                if (day) onSelectDay?.(day);
              }}
            >
              <CartesianGrid strokeDasharray="4 4" stroke="currentColor" opacity={0.15} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                domain={[0, 3]}
                ticks={[0, 1, 2, 3]}
                width={70}
                tick={{ fontSize: 10 }}
                tickFormatter={(v: number) => ["Sin indicar", "Leve", "Moderado", "Abundante"][v] ?? ""}
              />
              <Tooltip content={tooltip} />
              <Line isAnimationActive={false} type="monotone" dataKey="level" stroke="var(--color-period-flow)" strokeWidth={3} dot={<PhaseDot />} activeDot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

type SphPoint = SphincterChartPoint;

function SphincterChart({
  entries,
  onSelectDay,
}: {
  entries: TimelineEntry[];
  onSelectDay?: ((day: string) => void) | undefined;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const data = sphincterChartSeries(entries);
  if (!data.length)
    return <p className="mt-2 text-[13px] text-ink-soft">Todavía no hay datos de esfínteres para el gráfico.</p>;
  return (
    <div className="mt-2">
      <p className="text-[13px] text-ink-soft">Registros de pis y caca por día.</p>
      <div className="mt-2 h-64 w-full">
        {ready && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 12, bottom: 4, left: -18 }}
              onClick={(payload: unknown) => {
                const day = (payload as { activePayload?: { payload?: SphPoint }[] })?.activePayload?.[0]?.payload?.day;
                if (day) onSelectDay?.(day);
              }}
            >
              <CartesianGrid strokeDasharray="4 4" stroke="currentColor" opacity={0.15} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip labelFormatter={(l: string) => `Día ${l}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value: string) => <span className="text-ink">{value}</span>} />
              {SPHINCTER_CHART_SERIES.map((series) => (
                <Bar isAnimationActive={false} key={series.key} dataKey={series.key} name={series.name} fill={series.color} fillOpacity={series.opacity} radius={[4, 4, 0, 0]} cursor="pointer" />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

type CombinedPoint = { day: string; label: string; SLEEP?: number; MEAL?: number; MEDICATION?: number; ABC?: number; ABC_LEVEL?: number; PERIOD?: number; ILLNESS?: number; periodStart?: boolean; periodEnd?: boolean; illnessStart?: boolean; illnessEnd?: boolean } & Partial<Record<SphincterChartKey, number>>;

const DAY_MS = 86400000;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** Tramos de inicio a fin de cada regla y enfermedad (los abiertos llegan hasta el último día con datos). */
function combinedSpans(entries: TimelineEntry[], lastDay: string) {
  const spans: { kind: "PERIOD" | "ILLNESS"; start: string; end: string; open: boolean; name: string }[] = [];
  const period = entries.filter((e) => e.kind === "PERIOD" && e.at).sort((a, b) => (a.at < b.at ? -1 : 1));
  let start: string | null = null;
  let last: string | null = null;
  for (const e of period) {
    const d = e.at.slice(0, 10);
    const phase = String(e.row["phase"] ?? "");
    if (phase === "START" || start === null) start = d;
    last = d;
    if (phase === "END") {
      spans.push({ kind: "PERIOD", start, end: d, open: false, name: "Regla" });
      start = null;
    }
  }
  if (start && last) spans.push({ kind: "PERIOD", start, end: last, open: true, name: "Regla" });
  for (const ep of illnessChartEpisodes(entries)) {
    const last = ep.points.reduce((m, p) => (p.day > m ? p.day : m), ep.start);
    const end = ep.end ?? (lastDay > last ? lastDay : last);
    spans.push({ kind: "ILLNESS", start: ep.start, end, open: !ep.end, name: ep.name });
  }
  return spans;
}

function CombinedTooltip(props: { active?: boolean; label?: string; payload?: { name?: string; value?: number; color?: string }[] }) {
  if (!props.active || !props.payload?.length) return null;
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-[12px] text-card shadow-xl">
      <div className="mb-1 font-bold">{`Día ${props.label}`}</div>
      {props.payload.filter((p) => p.value != null).map((p) => (
        <div key={p.name} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: p.color }} />
          {p.name}: {p.value}
        </div>
      ))}
    </div>
  );
}

const EXTRA_SERIES = [
  { kind: "SLEEP", name: "Descanso (horas)", color: "oklch(0.68 0.11 295)" },
  { kind: "MEAL", name: "Comida (% comido)", color: "oklch(0.7 0.13 70)" },
  { kind: "MEDICATION", name: "Medicación (tomas)", color: "oklch(0.66 0.09 190)" },
] as const;

export function CombinedChart({ kinds, entries, onSelectDay }: { kinds: LogKind[]; entries: TimelineEntry[]; onSelectDay?: (day: string) => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const illnessEpisodes = kinds.includes("ILLNESS") ? illnessChartEpisodes(entries) : [];
  const periodEpisodes = kinds.includes("PERIOD") ? periodChartEpisodes(entries) : [];
  const byDay = new Map<string, CombinedPoint>();
  const get = (day: string) => {
    const p = byDay.get(day) ?? { day, label: dayLabel(day) };
    byDay.set(day, p);
    return p;
  };
  if (kinds.includes("ABC"))
    for (const b of behaviorChartSeries(entries)) {
      const p = get(b.day);
      p.ABC_LEVEL = b.total;
      p.ABC = b.count;
    }
  for (const e of entries) {
    if (!kinds.includes(e.kind) || !e.at) continue;
    const p = get(e.at.slice(0, 10));
    if (e.kind === "SPHINCTER") {
      const bucket = sphincterChartKey(e.row);
      p[bucket] = (p[bucket] ?? 0) + 1;
    }
  }
  for (const extra of EXTRA_SERIES) {
    if (!kinds.includes(extra.kind)) continue;
    for (const point of CHARTS[extra.kind].series(entries)) get(point.day)[extra.kind] = point.total;
  }
  for (const kind of ["PERIOD", "ILLNESS"] as const) {
    if (!kinds.includes(kind)) continue;
    for (const measurement of clinicalSeries(entries, kind)) {
      const p = get(measurement.day);
      p[kind] = measurement.level;
      if (kind === "PERIOD") { p.periodStart = measurement.start; p.periodEnd = measurement.end; }
      else { p.illnessStart = measurement.start; p.illnessEnd = measurement.end; }
    }
  }
  for (const episode of illnessEpisodes) {
    get(episode.start);
    if (episode.end) get(episode.end);
    for (const point of episode.points) Object.assign(get(point.day), { [episode.key]: point.level });
  }
  for (const episode of periodEpisodes) {
    for (const point of episode.points) Object.assign(get(point.day), { [episode.key]: point.level });
  }
  const sortedDays = [...byDay.keys()].sort();
  const lastDay = sortedDays[sortedDays.length - 1] ?? "";
  const spans = combinedSpans(entries.filter((e) => kinds.includes(e.kind)), lastDay);
  // Rellena los días de cada tramo para que el inicio y el fin se vean en su sitio.
  for (const sp of spans) for (let d = sp.start; d <= sp.end && d <= lastDay; d = addDays(d, 1)) get(d);
  const data = [...byDay.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
  const feverValues = illnessEpisodes.flatMap((e) => e.points.map((p) => p.level));
  if (!data.length) return <p className="mt-2 text-[13px] text-ink-soft">Todavía no hay datos para el gráfico.</p>;
  return (
    <div className="chart-landscape mt-2">
      <p className="text-[13px] text-ink-soft">Barras: esfínteres. Curva roja oscura: sangrado. Curva azul: fiebre medida en ºC. Líneas de conducta: suma de niveles y total. Descanso (h, 0–24) y comida (%, 0–100): líneas punteadas con su eje a la derecha, del mismo color. I: inicio · F: fin. Pulsa un día para ver sus registros.</p>
      {spans.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {spans.map((sp) => (
            <span key={`${sp.kind}-${sp.start}`} className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${sp.kind === "PERIOD" ? "bg-period-flow/15" : "bg-sky/15"}`}>
              {sp.name}: inicio {new Date(`${sp.start}T12:00:00`).toLocaleDateString("es-ES")} · {sp.open ? "en curso" : `fin ${new Date(`${sp.end}T12:00:00`).toLocaleDateString("es-ES")}`}
            </span>
          ))}
        </div>
      )}
      <div className="mt-2 overflow-x-auto">
      <div className="chart-landscape-plot h-80 w-full min-w-[440px]">
        {ready && (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} style={onSelectDay ? { cursor: "pointer" } : undefined} onClick={(payload: unknown) => { const ev = payload as { activePayload?: { payload?: { day?: string } }[]; activeIndex?: number | string | null; activeLabel?: string | number }; const idx = ev?.activeIndex == null ? -1 : Number(ev.activeIndex); const day = ev?.activePayload?.[0]?.payload?.day ?? (idx >= 0 ? data[idx]?.day : undefined) ?? data.find((d) => d.label === ev?.activeLabel)?.day; if (day) onSelectDay?.(day); }} margin={{ top: 22, right: 0, bottom: illnessEpisodes.length ? 78 : 4, left: -8 }}>
              <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={{ opacity: 0.3 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} label={{ value: "Registros / nivel", angle: -90, position: "insideLeft", offset: 16, fontSize: 11, opacity: 0.6 }} />
              {kinds.includes("ABC") && <YAxis yAxisId="abc" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} label={{ value: "Conducta", angle: 90, position: "insideRight", offset: 16, fontSize: 11, opacity: 0.6 }} />}
              {kinds.includes("ILLNESS") && <YAxis yAxisId="fever" orientation="right" domain={feverValues.length ? [Math.min(...feverValues) - 0.5, Math.max(...feverValues) + 0.5] : [36, 37]} tick={{ fontSize: 10 }} unit=" ºC" width={54} />}
              {EXTRA_SERIES.filter((x) => kinds.includes(x.kind)).map((x) => <YAxis key={x.kind} yAxisId={x.kind} orientation="right" width={44} allowDecimals={false} domain={x.kind === "MEAL" ? [0, 100] : x.kind === "SLEEP" ? [0, 24] : [0, "dataMax"]} {...(x.kind === "MEAL" ? { ticks: [0, 25, 50, 75, 100] } : x.kind === "SLEEP" ? { ticks: [0, 6, 12, 18, 24] } : {})} unit={x.kind === "MEAL" ? "%" : x.kind === "SLEEP" ? "h" : ""} tick={{ fontSize: 10, fill: x.color }} tickLine={false} axisLine={{ stroke: x.color, opacity: 0.6 }} />)}
              <Tooltip content={<CombinedTooltip />} cursor={{ fill: "currentColor", opacity: 0.05 }} />
              <Legend payloadUniqBy={(item) => String(item.value)} wrapperStyle={{ fontSize: 12, paddingTop: illnessEpisodes.length ? 52 : 0 }} iconType="circle" formatter={(value: string) => <span className="text-ink">{value}</span>} />
              {illnessEpisodes.filter((episode) => episode.points.length > 0).map((episode) => <Area key={episode.key} type="monotone" fill="var(--color-illness-fill)" fillOpacity={0.3} baseValue="dataMin" dataKey={episode.key} yAxisId="fever" name={`${episode.name}: fiebre (ºC)`} stroke="var(--color-sky)" strokeWidth={3} connectNulls isAnimationActive={false} dot={(p: { cx?: number; cy?: number; payload?: CombinedPoint }) => <ClinicalDot cx={p.cx} cy={p.cy} payload={episode.points.find((point) => point.day === p.payload?.day)} color="var(--color-sky)" />} />)}
              {illnessEpisodes.filter((episode) => episode.points.length === 1).flatMap((episode) => episode.points.map((point) => <Customized key={`${episode.key}-${point.day}`} component={<ClinicalSingleFill day={dayLabel(point.day)} level={point.level} color="var(--color-illness-fill)" axisId="fever" />} />))}
              {illnessEpisodes.length > 0 && <Customized component={<IllnessDateMarkers entries={entries} label={dayLabel} />} />}
              {kinds.includes("SPHINCTER") && SPHINCTER_CHART_SERIES.map((series) => (
                <Bar key={series.key} dataKey={series.key} name={series.name} fill={series.color} fillOpacity={series.opacity} stroke={series.color} radius={[6, 6, 0, 0]} isAnimationActive={false} />
              ))}
              {kinds.includes("ABC") && <Line yAxisId="abc" type="monotone" dataKey="ABC" name="Conducta: total" stroke="var(--color-behavior-count)" strokeWidth={2.5} strokeDasharray="6 4" connectNulls isAnimationActive={false} dot={{ r: 4.5, fill: "var(--color-card)", stroke: "var(--color-behavior-count)", strokeWidth: 2 }} />}
              {kinds.includes("ABC") && (
                <Line yAxisId="abc" type="monotone" dataKey="ABC_LEVEL" name="Conducta: suma de niveles" stroke="var(--color-behavior-level)" strokeWidth={3} connectNulls isAnimationActive={false} dot={{ r: 5, fill: "var(--color-behavior-level)", stroke: "white", strokeWidth: 2 }} />
              )}
              {EXTRA_SERIES.filter((x) => kinds.includes(x.kind)).map((x) => <Line key={x.kind} yAxisId={x.kind} type="monotone" dataKey={x.kind} name={x.name} stroke={x.color} strokeWidth={2.5} strokeDasharray="2 4" connectNulls isAnimationActive={false} dot={{ r: 4, fill: x.color, stroke: "white", strokeWidth: 1.5 }} />)}
              {periodEpisodes.map((episode, index) => <Area key={episode.key} type="monotone" fill="var(--color-period-fill)" fillOpacity={0.3} baseValue={0} dataKey={episode.key} name="Menstruación (sangrado 1-3)" legendType={index === 0 ? "circle" : "none"} stroke="var(--color-period-flow)" strokeWidth={3} connectNulls isAnimationActive={false} dot={(p: { cx?: number; cy?: number; payload?: CombinedPoint }) => <ClinicalDot cx={p.cx} cy={p.cy} color="var(--color-period-flow)" payload={episode.points.find((point) => point.day === p.payload?.day)} />} />)}
              {periodEpisodes.filter((episode) => episode.points.length === 1).flatMap((episode) => episode.points.map((point) => <Customized key={`${episode.key}-${point.day}`} component={<ClinicalSingleFill day={dayLabel(point.day)} level={point.level} color="var(--color-period-fill)" />} />))}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
      </div>
    </div>
  );
}
