import type { LogKind } from "@/lib/logs";

type Entry = {
  kind: LogKind;
  at: string;
  row: Record<string, unknown>;
};

const num = (v: unknown) => (typeof v === "number" ? v : null);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const day = (iso: string) => iso.slice(0, 10);

/** Observaciones automáticas y sencillas a partir de los registros. */
export function findPatterns(entries: Entry[]): string[] {
  const out: string[] = [];
  const abc = entries.filter((e) => e.kind === "ABC");
  const sleep = entries.filter((e) => e.kind === "SLEEP");
  const meals = entries.filter((e) => e.kind === "MEAL");
  const period = entries.filter((e) => e.kind === "PERIOD");

  if (abc.length < 3) {
    out.push("Todavía hay pocos registros de conducta para ver patrones claros.");
    return out;
  }

  // Conductas por día
  const perDay = new Map<string, number>();
  for (const e of abc) perDay.set(day(e.at), (perDay.get(day(e.at)) ?? 0) + 1);
  const daysCount = [...perDay.values()];
  const media = daysCount.reduce((a, b) => a + b, 0) / daysCount.length;
  out.push(`Hay una media de ${media.toFixed(1)} conductas por día con registros.`);

  // Franja del día con más conductas
  const bands = [
    { label: "por la mañana (6:00-12:00)", from: 6, to: 12 },
    { label: "por la tarde (12:00-18:00)", from: 12, to: 18 },
    { label: "al final del día (18:00-24:00)", from: 18, to: 24 },
    { label: "de noche (0:00-6:00)", from: 0, to: 6 },
  ];
  const counts = bands.map((b) => ({
    ...b,
    n: abc.filter((e) => {
      const h = new Date(e.at).getHours();
      return h >= b.from && h < b.to;
    }).length,
  }));
  const top = counts.sort((a, b) => b.n - a.n)[0];
  if (top && top.n > 0) {
    const pct = Math.round((top.n / abc.length) * 100);
    out.push(`El ${pct}% de las conductas ocurren ${top.label}.`);
  }

  // Sueño corto y conductas
  const hoursByDay = new Map<string, number>();
  for (const e of sleep) {
    const start = str(e.row["sleep_start"]);
    const end = str(e.row["sleep_end"]);
    if (!start || !end) continue;
    const h = (new Date(end).getTime() - new Date(start).getTime()) / 3600000;
    if (h > 0 && h < 24) hoursByDay.set(day(end), (hoursByDay.get(day(end)) ?? 0) + h);
  }
  if (hoursByDay.size >= 4) {
    const all = [...hoursByDay.values()];
    const mediaSueno = all.reduce((a, b) => a + b, 0) / all.length;
    const shortDays = [...hoursByDay.entries()].filter(([, h]) => h < mediaSueno);
    const longDays = [...hoursByDay.entries()].filter(([, h]) => h >= mediaSueno);
    const avg = (list: [string, number][]) =>
      list.length ? list.reduce((a, [d]) => a + (perDay.get(d) ?? 0), 0) / list.length : 0;
    const short = avg(shortDays);
    const long = avg(longDays);
    out.push(`La media de descanso es de ${mediaSueno.toFixed(1)} h por noche.`);
    if (short > long * 1.2 && short > 0) {
      out.push(
        `Los días que descansa menos de ${mediaSueno.toFixed(1)} h hay más conductas (${short.toFixed(1)} frente a ${long.toFixed(1)}).`,
      );
    } else if (long > 0 && short <= long) {
      out.push("No se aprecia que dormir menos aumente las conductas en este periodo.");
    }
  }

  // Intensidad media
  const inten = abc.map((e) => num(e.row["intensity"])).filter((v): v is number => v !== null);
  if (inten.length) {
    out.push(
      `La intensidad media de las conductas es ${(inten.reduce((a, b) => a + b, 0) / inten.length).toFixed(1)} sobre 5.`,
    );
  }

  // Menstruación
  if (period.length) {
    const periodDays = new Set<string>();
    for (const e of period) {
      const start = new Date(str(e.row["period_start"]));
      const end = str(e.row["period_end"]) ? new Date(str(e.row["period_end"])) : start;
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        periodDays.add(d.toISOString().slice(0, 10));
      }
    }
    const inPeriod = abc.filter((e) => periodDays.has(day(e.at))).length;
    const daysIn = [...perDay.keys()].filter((d) => periodDays.has(d)).length;
    const daysOut = perDay.size - daysIn;
    if (daysIn > 0 && daysOut > 0) {
      const a = inPeriod / daysIn;
      const b = (abc.length - inPeriod) / daysOut;
      out.push(
        a > b * 1.2
          ? `Durante la menstruación hay más conductas por día (${a.toFixed(1)} frente a ${b.toFixed(1)}).`
          : `Durante la menstruación las conductas se mantienen similares (${a.toFixed(1)} frente a ${b.toFixed(1)} por día).`,
      );
    }
  }

  // Rechazos en comidas
  const rejects = meals.filter((e) => str(e.row["sensory_rejection"]).trim()).length;
  if (meals.length >= 3) {
    out.push(
      rejects
        ? `Ha habido rechazo de comida en ${rejects} de ${meals.length} comidas registradas.`
        : `No se ha registrado rechazo en las ${meals.length} comidas anotadas.`,
    );
  }

  // Antecedente más repetido
  const ants = new Map<string, number>();
  for (const e of abc) {
    const key = `${str(e.row["antecedent"])} ${str(e.row["triggers"])}`.trim().toLowerCase();
    if (key.length < 4) continue;
    ants.set(key, (ants.get(key) ?? 0) + 1);
  }
  const topAnt = [...ants.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topAnt && topAnt[1] > 1) {
    out.push(`El desencadenante más repetido es "${topAnt[0]}" (${topAnt[1]} veces).`);
  }

  return out;
}
