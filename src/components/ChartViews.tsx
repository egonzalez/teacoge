import { useEffect, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { LogKind, TimelineEntry } from "@/lib/logs";
import { behaviorCalendar, ILLNESS_LEVELS, panelSeries } from "@/lib/chartViews";

const HEAT_OPACITY = [0, 0.18, 0.34, 0.5, 0.7, 0.92];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function Panel({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <p className="px-3 py-1.5 text-center text-[13px] font-extrabold text-ink" style={{ background: `color-mix(in oklab, ${tone} 22%, transparent)` }}>{title}</p>
      <div className="h-44 w-full px-1 pb-1">{children}</div>
    </div>
  );
}

/** Opción 2: paneles alineados por fecha para Conducta, Menstruación y Enfermedad. */
export function ChartPanels({ kinds, entries }: { kinds: LogKind[]; entries: TimelineEntry[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const data = panelSeries(entries.filter((e) => kinds.includes(e.kind)));
  if (!data.length) return null;
  const axis = { tick: { fontSize: 10 }, tickLine: false } as const;
  const margin = { top: 10, right: 10, bottom: 0, left: -14 };
  return (
    <div className="mt-4">
      <p className="text-[15px] font-extrabold">Panel por ficha</p>
      <p className="text-[13px] text-ink-soft">Las mismas fechas en cada gráfica para comparar.</p>
      <div className="mt-2 grid gap-2 md:grid-cols-3">
        {kinds.includes("ABC") && (
          <Panel title="Conducta" tone="var(--color-behavior-count)">
            {ready && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={margin} syncId="panels">
                  <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12} />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis allowDecimals={false} {...axis} />
                  <Tooltip labelFormatter={(l: string) => `Día ${l}`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} formatter={(v: string) => <span className="text-ink">{v}</span>} />
                  <Line dataKey="abcLevel" name="Suma de niveles" stroke="var(--color-behavior-level)" strokeWidth={2.5} connectNulls dot={{ r: 3.5, fill: "var(--color-behavior-level)" }} />
                  <Line dataKey="abcCount" name="Total de conductas" stroke="var(--color-behavior-count)" strokeWidth={2} strokeDasharray="5 4" connectNulls dot={{ r: 3.5, fill: "var(--color-card)" }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Panel>
        )}
        {kinds.includes("PERIOD") && (
          <Panel title="Menstruación" tone="var(--color-period-flow)">
            {ready && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.map((p) => ({ ...p, period: p.period ?? 0 }))} margin={margin} syncId="panels">
                  <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12} />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis domain={[0, 3]} ticks={[0, 1, 2, 3]} {...axis} />
                  <Tooltip labelFormatter={(l: string) => `Día ${l}`} formatter={(v: number) => [["Sin sangrado", "Leve", "Moderado", "Abundante"][v] ?? v, "Sangrado"]} />
                  <Line type="stepAfter" dataKey="period" name="Sangrado (nivel)" stroke="var(--color-period-flow)" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Panel>
        )}
        {kinds.includes("ILLNESS") && (
          <Panel title="Enfermedad" tone="var(--color-sky)">
            {ready && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ ...margin, left: 18 }} syncId="panels">
                  <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12} />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis domain={[0, 3]} ticks={[0, 1, 2, 3]} tickFormatter={(v: number) => ILLNESS_LEVELS[v] ?? ""} {...axis} width={70} />
                  <Tooltip labelFormatter={(l: string) => `Día ${l}`} formatter={(v: number) => [ILLNESS_LEVELS[v] ?? v, "Estado"]} />
                  <Line dataKey="illness" name="Estado de enfermedad" stroke="var(--color-sky)" strokeWidth={2.5} dot={{ r: 3.5, fill: "var(--color-sky)" }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}

/** Opción 3: mapa de calor mensual con la suma de niveles de conducta. */
export function IntensityCalendar({ entries }: { entries: TimelineEntry[] }) {
  const months = behaviorCalendar(entries);
  if (!months.length) return null;
  return (
    <div className="mt-4">
      <p className="text-[15px] font-extrabold">Calendario de intensidad</p>
      <p className="text-[13px] text-ink-soft">S: suma de niveles · C: total de conductas. Más oscuro, más intensidad.</p>
      {months.map((m) => (
        <div key={m.key} className="mt-2 rounded-2xl border border-border bg-card p-2">
          <p className="px-1 text-[14px] font-extrabold">{m.title}</p>
          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-ink-soft">
            {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {m.weeks.flat().map((c, i) =>
              c ? (
                <div
                  key={c.day}
                  className="min-h-11 rounded-lg p-1 text-left text-ink"
                  style={{ background: c.level ? `color-mix(in oklab, var(--color-behavior-count) ${HEAT_OPACITY[c.level]! * 100}%, var(--color-card))` : "var(--color-canvas)" }}
                >
                  <div className="text-[12px] font-extrabold">{Number(c.day.slice(8))}</div>
                  {c.count > 0 && <div className="text-[9px] font-bold leading-tight">S:{c.total} C:{c.count}</div>}
                </div>
              ) : (
                <div key={`e-${i}`} />
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
