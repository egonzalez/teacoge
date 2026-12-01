import type { TimelineEntry } from "@/lib/logs";
import { behaviorCalendar, calendarRecordCounts, CALENDAR_RECORD_SERIES, ILLNESS_LEVELS } from "@/lib/chartViews";

const FLOW_TEXT = ["", "leve", "moderado", "abundante"];

const HEAT_OPACITY = [0, 0.18, 0.34, 0.5, 0.7, 0.92];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const MARKS = [
  { key: "period", label: "Menstruación", color: "var(--color-period-flow)" },
  { key: "illness", label: "Enfermedad", color: "var(--color-sky)" },
  { key: "urine", label: "Pis", color: "var(--color-sph-urine-normal)" },
  { key: "feces", label: "Caca", color: "var(--color-sph-feces-normal)" },
  { key: "escapes", label: "Escapes", color: "var(--color-sph-feces-escape)" },
] as const;

function Square({ color, title, n, big }: { color: string; title?: string | undefined; n?: number | string | undefined; big?: boolean | undefined }) {
  return (
    <span title={title} className={`inline-flex items-center justify-center rounded-[3px] border font-extrabold leading-none text-ink ${big ? "h-4 min-w-4 border-ink px-0.5 text-[9px]" : "h-3 min-w-3 border-border px-px text-[8px]"}`} style={{ background: color }}>
      {n ?? ""}
    </span>
  );
}

/** Calendario mensual: intensidad de conducta y marcas de menstruación, enfermedad y esfínteres. */
export function IntensityCalendar({ entries }: { entries: TimelineEntry[] }) {
  const months = behaviorCalendar(entries);
  const selectedKinds = new Set(entries.map((entry) => entry.kind));
  if (!months.length) return null;
  return (
    <div className="mt-4">
      <p className="text-[15px] font-extrabold">Calendario</p>
      <p className="text-[13px] text-ink-soft">Conducta — S: suma de niveles, C: total (más oscuro, más intensidad). El número de cada cuadrado es la cantidad de registros.</p>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-soft">
        {CALENDAR_RECORD_SERIES.filter((series) => selectedKinds.has(series.kind)).map((m) => (
          <span key={m.kind} className="inline-flex items-center gap-1"><Square color={m.color} />{m.short}</span>
        ))}
        <span className="inline-flex items-center gap-1"><Square color="var(--color-canvas)" big />I: inicio · F: fin</span>
      </div>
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
                  style={{ background: c.level ? `color-mix(in oklab, var(--color-behavior-count) ${(HEAT_OPACITY[c.level] ?? 0) * 100}%, var(--color-card))` : "var(--color-canvas)" }}
                >
                  <div className="text-[12px] font-extrabold">{Number(c.day.slice(8))}</div>
                  {c.count > 0 && <div className="text-[9px] font-bold leading-tight">S:{c.total} C:{c.count}</div>}
                  <div className="mt-0.5 grid gap-0.5">
                    {calendarRecordCounts(c).map((record) => (
                      <span key={record.kind} title={`${record.label}: ${record.count} registros`} aria-label={`${record.label}: ${record.count} registros`} className="flex min-w-0 flex-wrap items-center gap-0.5 text-[9px] font-semibold leading-tight">
                        <Square color={record.color} n={record.count} />{record.short}
                      </span>
                    ))}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-0.5">
                    {c.period > 0 && <Square color={MARKS[0].color} n={c.periodStart ? "I" : c.periodEnd ? "F" : c.periodN} big={c.periodStart || c.periodEnd} title={`Sangrado ${FLOW_TEXT[c.period]}${c.periodStart ? " · Inicio" : ""}${c.periodEnd ? " · Fin" : ""}`} />}
                    {c.illness > 0 && <Square color={MARKS[1].color} n={c.illnessStart ? "I" : c.illnessEnd ? "F" : c.illnessN || undefined} big={c.illnessStart || c.illnessEnd} title={`${ILLNESS_LEVELS[c.illness]}${c.illnessStart ? " · Inicio" : ""}${c.illnessEnd ? " · Fin" : ""}`} />}
                    {c.urine > 0 && <Square color={MARKS[2].color} n={c.urine} title={`Pis: ${c.urine}`} />}
                    {c.feces > 0 && <Square color={MARKS[3].color} n={c.feces} title={`Caca: ${c.feces}`} />}
                    {c.escapes > 0 && <Square color={MARKS[4].color} n={c.escapes} title={`Escapes: ${c.escapes}`} />}
                  </div>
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
