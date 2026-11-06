import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { clinicalSeries, type ClinicalPoint } from "@/lib/clinicalCharts";
import type { TimelineEntry } from "@/lib/logs";

export function ClinicalDot({ cx, cy, payload, color }: { cx?: number | undefined; cy?: number | undefined; payload?: ClinicalPoint | undefined; color: string }) {
  if (cx == null || cy == null || !payload) return <g />;
  const mark = payload.start && payload.end ? "I/F" : payload.start ? "I" : payload.end ? "F" : "";
  const size = mark ? 18 : 9;
  return <g><rect x={cx - size / 2} y={cy - size / 2} width={size} height={size} fill={color} stroke="var(--color-card)" strokeWidth={1.5} />{mark && <text x={cx} y={cy} dominantBaseline="central" textAnchor="middle" fill="var(--color-ink)" fontSize={mark === "I/F" ? 8 : 11} fontWeight={700}>{mark}</text>}</g>;
}
export function ClinicalChart({ kind, entries, onSelectDay }: { kind: "PERIOD" | "ILLNESS"; entries: TimelineEntry[]; onSelectDay?: ((day: string) => void) | undefined }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const data = clinicalSeries(entries, kind);
  const color = kind === "PERIOD" ? "var(--color-period-flow)" : "var(--color-sky)";
  if (!data.length) return <p className="mt-2 text-sm text-ink-soft">{kind === "ILLNESS" ? "No hay mediciones de fiebre registradas." : "No hay sangrado registrado."}</p>;
  return <div className="mt-2 h-64 w-full">{ready && <ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 20, right: 16, bottom: 4, left: 0 }} onClick={(state: unknown) => { const day = (state as { activePayload?: { payload?: ClinicalPoint }[] }).activePayload?.[0]?.payload?.day; if (day) onSelectDay?.(day); }}>
    <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12} />
    <XAxis dataKey="day" tickFormatter={(d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })} tick={{ fontSize: 11 }} />
    <YAxis domain={kind === "PERIOD" ? [0, 3] : ["dataMin - 0.5", "dataMax + 0.5"]} {...(kind === "PERIOD" ? { ticks: [0, 1, 2, 3] } : { unit: " ºC" })} tick={{ fontSize: 11 }} />
    <Tooltip labelFormatter={(d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-ES")} formatter={(v: number) => [kind === "ILLNESS" ? `${v} ºC` : v, kind === "ILLNESS" ? "Fiebre" : "Sangrado"]} />
    <Line type="monotone" dataKey="level" stroke={color} strokeWidth={3} strokeDasharray={kind === "PERIOD" ? "6 4" : undefined} isAnimationActive={false} dot={<ClinicalDot color={color} />} activeDot={false} />
  </LineChart></ResponsiveContainer>}</div>;
}