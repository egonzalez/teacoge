import type { TimelineEntry } from "@/lib/logs";
import { behaviorCalendar, ILLNESS_LEVELS } from "@/lib/chartViews";

const FLOW_TEXT = ["", "leve", "moderado", "abundante"];

const HEAT_OPACITY = [0, 0.18, 0.34, 0.5, 0.7, 0.92];
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

/** Calendario mensual: intensidad de conducta y marcas de menstruación, enfermedad y esfínteres. */
export function IntensityCalendar({ entries }: { entries: TimelineEntry[] }) {
  const months = behaviorCalendar(entries);
  if (!months.length) return null;
  return (
    <div className="mt-4">
      <p className="text-[15px] font-extrabold">Calendario</p>
      <p className="text-[13px] text-ink-soft">Conducta — S: suma de niveles, C: total (más oscuro, más intensidad). 🩸 menstruación · 🤒 enfermedad · 💧 pis · 💩 caca · ⚠️ escapes.</p>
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
                  <div className="flex flex-wrap gap-x-1 text-[9px] font-bold leading-tight">
                    {c.period > 0 && <span className="text-period-flow" title={`Sangrado ${FLOW_TEXT[c.period]}`}>🩸{c.period}</span>}
                    {c.illness > 0 && <span title={ILLNESS_LEVELS[c.illness]}>🤒{ILLNESS_LEVELS[c.illness]?.charAt(0)}</span>}
                    {c.urine > 0 && <span>💧{c.urine}</span>}
                    {c.feces > 0 && <span>💩{c.feces}</span>}
                    {c.escapes > 0 && <span>⚠️{c.escapes}</span>}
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
