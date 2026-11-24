import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, Customized, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { clinicalSeries, illnessChartEpisodes, type ClinicalPoint } from "@/lib/clinicalCharts";
import type { TimelineEntry } from "@/lib/logs";

/** A lone measurement has no curve width: shade only its marker footprint. */
/** Centre of a category on the x axis; band scales (charts with bars) return the band start. */
function axisX(xAxisMap: Record<string, { scale?: ((value: string) => number) & { bandwidth?: () => number } }> | undefined, day: string) {
  const scale = xAxisMap?.["0"]?.scale;
  const x = scale?.(day);
  return x == null ? undefined : x + (scale?.bandwidth?.() ?? 0) / 2;
}
export function ClinicalSingleFill({ day, level, color, axisId = "0", xAxisMap, yAxisMap, offset }: {
  day: string; level: number; color: string; axisId?: string;
  xAxisMap?: Record<string, { scale?: ((value: string) => number) & { bandwidth?: () => number } }>;
  yAxisMap?: Record<string, { scale?: (value: number) => number }>;
  offset?: { top?: number; height?: number };
}) {
  const x = axisX(xAxisMap, day);
  const y = yAxisMap?.[axisId]?.scale?.(level);
  if (x == null || y == null || offset?.top == null || offset.height == null) return null;
  return <rect x={x - 5} y={y} width={10} height={Math.max(0, offset.top + offset.height - y)} fill={color} fillOpacity={0.3} />;
}

export function ClinicalDot({ cx, cy, payload, color }: { cx?: number | undefined; cy?: number | undefined; payload?: ClinicalPoint | undefined; color: string }) {
  if (cx == null || cy == null || !payload) return <g />;
  const mark = payload.start && payload.end ? "I/F" : payload.start ? "I" : payload.end ? "F" : "";
  const size = mark ? 18 : 9;
  return <g><rect x={cx - size / 2} y={cy - size / 2} width={size} height={size} fill={color} stroke="var(--color-card)" strokeWidth={1.5} />{mark && <text x={cx} y={cy} dominantBaseline="central" textAnchor="middle" fill="var(--color-ink)" fontSize={mark === "I/F" ? 8 : 11} fontWeight={700}>{mark}</text>}</g>;
}
/** Date-only markers sit outside the temperature plot, so missing readings cannot imply zero fever. */
export function IllnessDateMarkers({ entries, label = (day: string) => day, onSelectDay, xAxisMap, offset }: {
  entries: TimelineEntry[]; label?: (day: string) => string; onSelectDay?: ((day: string) => void) | undefined;
  xAxisMap?: Record<string, { scale?: ((value: string) => number) & { bandwidth?: () => number } }>;
  offset?: { top?: number; height?: number };
}) {
  if (offset?.top == null || offset.height == null) return null;
  const y = offset.top + offset.height + 36;
  return <g aria-label="Fechas de enfermedad">{illnessChartEpisodes(entries).flatMap((episode) => {
    const dates = episode.end === episode.start ? [{ day: episode.start, mark: "I/F" }] : [{ day: episode.start, mark: "I" }, ...(episode.end ? [{ day: episode.end, mark: "F" }] : [])];
    return dates.map(({ day, mark }) => {
      const x = axisX(xAxisMap, label(day));
      if (x == null || !Number.isFinite(x)) return null;
      return <g key={`${episode.key}-${mark}`} onClick={() => onSelectDay?.(day)}><title>{`${episode.name}: ${mark === "I" ? "inicio" : mark === "F" ? "fin" : "inicio y fin"} ${day}${episode.points.length ? "" : " · Sin fiebre registrada"}`}</title><rect x={x - 9} y={y - 9} width={18} height={18} fill="var(--color-sky)" /><text x={x} y={y} dominantBaseline="central" textAnchor="middle" fill="var(--color-ink)" fontSize={mark === "I/F" ? 8 : 11} fontWeight={700}>{mark}</text></g>;
    });
  })}</g>;
}
export function ClinicalChart({ kind, entries, onSelectDay }: { kind: "PERIOD" | "ILLNESS"; entries: TimelineEntry[]; onSelectDay?: ((day: string) => void) | undefined }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const episodes = kind === "ILLNESS" ? illnessChartEpisodes(entries) : [];
  const days = [...new Set(episodes.flatMap((e) => [e.start, ...e.points.map((p) => p.day), ...(e.end ? [e.end] : [])]))].sort();
  const data = kind === "PERIOD" ? clinicalSeries(entries, kind) : days.map((day) => ({ day, ...Object.fromEntries(episodes.map((e) => [e.key, e.points.find((p) => p.day === day)?.level])) }));
  const color = kind === "PERIOD" ? "var(--color-period-flow)" : "var(--color-sky)";
  const fill = kind === "PERIOD" ? "var(--color-period-fill)" : "var(--color-illness-fill)";
  const measured = clinicalSeries(entries, kind);
  const single = kind === "PERIOD" && measured.length === 1 ? measured[0] : undefined;
  if (!data.length) return <p className="mt-2 text-sm text-ink-soft">{kind === "ILLNESS" ? "No hay mediciones de fiebre registradas." : "No hay sangrado registrado."}</p>;
  return <div className="mt-2 h-64 w-full">{ready && <ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 20, right: 16, bottom: kind === "ILLNESS" ? 56 : 4, left: 0 }} onClick={(state: unknown) => { const day = (state as { activePayload?: { payload?: ClinicalPoint }[] }).activePayload?.[0]?.payload?.day; if (day) onSelectDay?.(day); }}>
    <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12} />
    <XAxis dataKey="day" tickFormatter={(d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })} tick={{ fontSize: 11 }} />
    <YAxis domain={kind === "PERIOD" ? [0, 3] : (measured.length ? [Math.min(...measured.map((p) => p.level)) - 0.5, Math.max(...measured.map((p) => p.level)) + 0.5] : [36, 37])} {...(kind === "PERIOD" ? { ticks: [0, 1, 2, 3] } : { unit: " ºC" })} tick={{ fontSize: 11 }} />
    <Tooltip labelFormatter={(d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-ES")} formatter={(v: number) => [kind === "ILLNESS" ? `${v} ºC` : v, kind === "ILLNESS" ? "Fiebre" : "Sangrado"]} />
    {single && <Customized component={<ClinicalSingleFill day={single.day} level={single.level} color={fill} />} />}
    {kind === "PERIOD" && <Area type="monotone" dataKey="level" stroke={color} fill={fill} fillOpacity={0.3} baseValue="dataMin" strokeWidth={3} isAnimationActive={false} dot={<ClinicalDot color={color} />} activeDot={false} />}
    {episodes.filter((e) => e.points.length > 0).map((e) => <Area key={e.key} type="monotone" dataKey={e.key} name={`${e.name}: fiebre`} stroke={color} fill={fill} fillOpacity={0.3} baseValue="dataMin" strokeWidth={3} isAnimationActive={false} dot={<ClinicalDot color={color} />} activeDot={false} />)}
    {episodes.flatMap((e) => e.points.map((p) => <Customized key={`${e.key}-${p.day}`} component={<ClinicalSingleFill day={p.day} level={p.level} color={fill} />} />))}
    {kind === "ILLNESS" && <Customized component={<IllnessDateMarkers entries={entries} onSelectDay={onSelectDay} />} />}
  </AreaChart></ResponsiveContainer>}</div>;
}