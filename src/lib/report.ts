import { selectHistoryExport, type HistoryExportSelection } from "./historyExportSelection";
import {
  FUNCTION_LABEL,
  KIND_LABEL,
  PERIOD_FLOW,
  type LogKind,
  type TimelineEntry,
} from "@/lib/logs";
import { illnessChartEpisodes } from "@/lib/clinicalCharts";
import { drawCombinedChart, pdfTable, buildSheets } from "@/lib/export";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : null);

export type SummaryBlock = { title: string; lines: string[] };

/** Resumen para llevar al médico o al centro educativo. */
export function buildSummary(entries: TimelineEntry[]): SummaryBlock[] {
  const of = (kind: LogKind) => entries.filter((e) => e.kind === kind);
  entries = entries.filter((e) => e.kind !== "PICTOGRAM");
  const days = new Set(entries.map((e) => e.at.slice(0, 10)));
  const dayCount = Math.max(days.size, 1);
  const blocks: SummaryBlock[] = [];

  const abc = of("ABC");
  if (abc.length) {
    const intensities = abc.map((e) => num(e.row["intensity"])).filter((n): n is number => n !== null);
    const functions = new Map<string, number>();
    const behaviors = new Map<string, number>();
    for (const e of abc) {
      const fn = FUNCTION_LABEL[str(e.row["inferred_function"])] ?? "Sin determinar";
      functions.set(fn, (functions.get(fn) ?? 0) + 1);
      const b = str(e.row["behavior"]).trim();
      if (b) behaviors.set(b, (behaviors.get(b) ?? 0) + 1);
    }
    const top = (m: Map<string, number>, n: number) =>
      [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
    blocks.push({
      title: "Conducta",
      lines: [
        `${abc.length} episodios · media de ${(abc.length / dayCount).toFixed(1)} al día`,
        intensities.length
          ? `Intensidad media ${(intensities.reduce((a, b) => a + b, 0) / intensities.length).toFixed(1)}/5 · máxima ${Math.max(...intensities)}/5`
          : "Sin intensidad registrada",
        `Funciones: ${top(functions, 4).map(([k, v]) => `${k} (${v})`).join(", ")}`,
        behaviors.size
          ? `Conductas más frecuentes: ${top(behaviors, 4).map(([k, v]) => `${k} (${v})`).join(", ")}`
          : "",
      ].filter(Boolean),
    });
  }

  const sleep = of("SLEEP");
  if (sleep.length) {
    const hours = sleep
      .map((e) => {
        const a = str(e.row["sleep_start"]);
        const b = str(e.row["sleep_end"]);
        return a && b ? (new Date(b).getTime() - new Date(a).getTime()) / 3600000 : null;
      })
      .filter((n): n is number => n !== null && n > 0);
    const awakenings = sleep.map((e) => num(e.row["awakenings"]) ?? 0);
    blocks.push({
      title: "Descanso",
      lines: [
        `${sleep.length} noches registradas`,
        hours.length
          ? `Media de ${(hours.reduce((a, b) => a + b, 0) / hours.length).toFixed(1)} h · mínimo ${Math.min(...hours).toFixed(1)} h · máximo ${Math.max(...hours).toFixed(1)} h`
          : "Sin duración registrada",
        `Despertares por noche: media ${(awakenings.reduce((a, b) => a + b, 0) / awakenings.length).toFixed(1)}`,
      ],
    });
  }

  const meals = of("MEAL");
  if (meals.length) {
    const pct = meals
      .map((e) => num(e.row["amount_eaten_percentage"]))
      .filter((n): n is number => n !== null);
    const rejections = meals.map((e) => str(e.row["sensory_rejection"]).trim()).filter(Boolean);
    blocks.push({
      title: "Alimentación",
      lines: [
        `${meals.length} tomas registradas · ${(meals.length / dayCount).toFixed(1)} al día`,
        pct.length
          ? `Cantidad comida media ${Math.round(pct.reduce((a, b) => a + b, 0) / pct.length)}%`
          : "Sin cantidad registrada",
        rejections.length ? `Rechazos sensoriales: ${rejections.length}` : "Sin rechazos registrados",
      ],
    });
  }

  const sph = of("SPHINCTER");
  if (sph.length) {
    const accidents = sph.filter(
      (e) => str(e.row["initiative"]) === "ACCIDENT" || str(e.row["location"]) === "ACCIDENT",
    ).length;
    const independent = sph.filter((e) => str(e.row["initiative"]) === "INDEPENDENT").length;
    blocks.push({
      title: "Esfínteres",
      lines: [
        `${sph.length} registros · ${(sph.length / dayCount).toFixed(1)} al día`,
        `Autónomos: ${independent} · escapes o accidentes: ${accidents}`,
      ],
    });
  }

  const med = of("MEDICATION");
  if (med.length) {
    const byName = new Map<string, number>();
    for (const e of med) {
      const n = str(e.row["medication_name"]).trim() || "Sin nombre";
      byName.set(n, (byName.get(n) ?? 0) + 1);
    }
    const sideEffects = med.map((e) => str(e.row["side_effects"]).trim()).filter(Boolean);
    blocks.push({
      title: "Medicación",
      lines: [
        `${med.length} tomas registradas`,
        [...byName.entries()].map(([k, v]) => `${k}: ${v} tomas`).join(" · "),
        sideEffects.length
          ? `Efectos secundarios anotados: ${sideEffects.slice(0, 5).join("; ")}`
          : "Sin efectos secundarios anotados",
      ],
    });
  }

  const period = of("PERIOD");
  if (period.length) {
    const pain = period.map((e) => num(e.row["pain"])).filter((n): n is number => n !== null);
    const flows = period.map((e) => PERIOD_FLOW[str(e.row["flow"])] ?? "").filter(Boolean);
    blocks.push({
      title: "Menstruación",
      lines: [
        `${period.length} registros`,
        flows.length ? `Sangrado: ${flows.join(", ")}` : "",
        pain.length
          ? `Dolor medio ${(pain.reduce((a, b) => a + b, 0) / pain.length).toFixed(1)}/5`
          : "",
      ].filter(Boolean),
    });
  }

  const illnesses = illnessChartEpisodes(entries);
  if (illnesses.length) {
    const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-ES");
    const days = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000) + 1;
    blocks.push({
      title: "Enfermedad",
      lines: illnesses.map((ep) => {
        const max = ep.points.length ? Math.max(...ep.points.map((p) => p.level)) : null;
        const peak = ep.points.find((p) => p.level === max);
        return `${ep.name}: inicio ${fmt(ep.start)} · ${ep.end ? `fin ${fmt(ep.end)} · ${days(ep.start, ep.end)} día(s)` : "en curso"} · ${max != null && peak ? `fiebre máxima ${max} ºC el ${fmt(peak.day)}` : "sin fiebre registrada"}`;
      }),
    });
  }

  if (!blocks.length) return [];

  const counts = ([...new Set(entries.map((e) => e.kind))] as LogKind[])
    .map((k) => `${KIND_LABEL[k]}: ${of(k).length}`)
    .join(" · ");
  blocks.unshift({
    title: "Resumen general",
    lines: [`${entries.length} registros en ${days.size} día(s)`, counts],
  });

  return blocks;
}

/** Informe resumen en PDF, listo para el médico o el centro educativo. */
export async function exportSummaryPdf(
  patientName: string,
  periodLabel: string,
  entries: TimelineEntry[],
  selection?: HistoryExportSelection,
) {
  const { charts, records } = selectHistoryExport(entries, selection);
  const blocks = buildSummary(records);
  if (!charts.length && !records.length) throw new Error("No hay datos en la selección que exportar");

  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  let y = margin;

  const line = (text: string, size: number, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    for (const part of doc.splitTextToSize(text, width) as string[]) {
      if (y > doc.internal.pageSize.getHeight() - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(part, margin, y);
      y += size + 5;
    }
  };

  line(`Informe resumen · ${patientName}`, 18, true);
  line(`Periodo: ${periodLabel}`, 11);
  line(`Generado el ${new Date().toLocaleDateString("es-ES")} con TEAcoge`, 10);
  y += 10;

  y = drawCombinedChart(doc, charts, margin, y, width);

  for (const block of blocks) {
    y = await pdfTable(doc, y, block.title, ["Dato"], block.lines.map((l) => [l]));
  }

  const menstruation = buildSheets(records).find((s) => s.kind === "PERIOD");
  if (menstruation?.rows.length) {
    const headings = Object.keys(menstruation.rows[0] ?? {});
    y = await pdfTable(doc, y, "Menstruación · registros", headings, menstruation.rows.map((row) => headings.map((key) => row[key] ?? "")));
  }

  const real = [...records].filter((e) => e.kind !== "PICTOGRAM").sort((a, b) => (a.at < b.at ? -1 : 1));
  if (real.length) y = await pdfTable(doc, y, "Registros del periodo", ["Fecha", "Hora", "Ficha", "Registro", "Detalle"], real.map((entry) => {
    const date = new Date(entry.at);
    return [
      date.toLocaleDateString("es-ES"),
      date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
      KIND_LABEL[entry.kind],
      entry.title,
      entry.subtitle ?? "",
    ];
  }));
  void y;

  const name = `TEAcoge-informe-${patientName.replace(/\s+/g, "-")}-${new Date().toISOString().slice(0, 10)}.pdf`;
  const blob = doc.output("blob") as Blob;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body?.appendChild(a);
  a.click();
  a.remove?.();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return name;
}
