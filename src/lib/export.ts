import { drawModernCharts } from "./pdfCharts";
import { illnessChartEpisodes, periodEpisodeGaps, periodEpisodes } from "./clinicalCharts";
import { buildPlanTable } from "./medicationPlanRows";
import {
  ENVIRONMENT_LABEL,
  FUNCTION_LABEL,
  KIND_LABEL,
  PERIOD_FLOW,
  PERIOD_PHASE,
  periodCycles,
  SPHINCTER_INITIATIVE,
  SPHINCTER_LOCATION,
  SPHINCTER_TYPE,
  formatTime,
  type LogKind,
  type TimelineEntry,
} from "@/lib/logs";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const val = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function dateTime(iso: string) {
  if (!iso) return "";
  return `${new Date(iso).toLocaleDateString("es-ES")} ${formatTime(iso)}`;
}

function durationDays(start: string, end: string) {
  if (!start || !end) return "";
  const d = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  return String(Math.round((d(end) - d(start)) / 86400000) + 1);
}

/** Inicio y fin de cada regla según las fases registradas. */
export function periodSpans(entries: TimelineEntry[]) {
  return periodEpisodes(entries);
}

/** Inicio y fin de la regla a la que pertenece un registro. */
function periodBounds(entries: TimelineEntry[], at: string) {
  const sp = periodSpans(entries).find((x) => at >= x.start && at <= (x.end ?? x.last));
  const f = (d: string) => new Date(d).toLocaleDateString("es-ES");
  return { "Inicio de la regla": sp ? f(sp.start) : "", "Fin de la regla": sp ? (sp.end ? f(sp.end) : "En curso") : "" };
}

const PDF_HEAD: [number, number, number] = [245, 225, 215];
type PdfDoc = InstanceType<typeof import("jspdf").jsPDF>;
/** Tabla legible con cabecera pastel; devuelve la nueva posición vertical. */
export async function pdfTable(doc: PdfDoc, y: number, title: string, head: string[], body: string[][]) {
  const { default: autoTable } = await import("jspdf-autotable");
  const pageH = doc.internal.pageSize.getHeight();
  if (y > pageH - 90) {
    doc.addPage();
    y = 40;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(40);
  doc.text(title, 40, y);
  autoTable(doc, {
    startY: y + 6,
    rowPageBreak: "avoid",
    head: [head],
    body: body.map((r) => r.map((c) => c || "—")),
    margin: { left: 40, right: 40 },
    // Apaisado y letra compacta para que cada registro quepa, si es posible, en una línea.
    styles: { font: "helvetica", fontSize: 7.5, cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 }, textColor: 40, lineColor: 225, lineWidth: 0.5, overflow: "linebreak" },
    headStyles: { fillColor: PDF_HEAD, textColor: 30, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [250, 248, 245] },
  });
  return ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 22;
}

type Sheet = { kind: LogKind; rows: Record<string, string>[] };

export function buildSheets(entries: TimelineEntry[]): Sheet[] {
  const of = (kind: LogKind) => entries.filter((e) => e.kind === kind);
  const illnessEpisodes = illnessChartEpisodes(entries);
  const illnessEpisodeOf = (e: TimelineEntry) => {
    const day = e.at.slice(0, 10);
    const name = (str(e.row["illness"]) || "Enfermedad").trim().toLocaleLowerCase("es");
    return illnessEpisodes.filter((ep) => ep.name.trim().toLocaleLowerCase("es") === name && ep.start <= day && (!ep.end || day <= ep.end)).at(-1);
  };

  const cycles = new Map(periodCycles(entries).map((c) => [c.at, c.daysSincePrevious]));
  const gaps = new Map(periodEpisodeGaps(periodEpisodes(entries)).rows.map((g) => [g.start, g.gapDays]));
  const sheets: Sheet[] = [
    {
      kind: "ABC",
      rows: of("ABC").map((e) => ({
        "Fecha y hora": dateTime(e.at),
        Conducta: str(e.row["behavior"]),
        Antecedente: str(e.row["antecedent"]),
        Desencadenantes: str(e.row["triggers"]),
        Consecuencia: str(e.row["consequence"]),
        Regulación: str(e.row["regulation"]),
        Intensidad: val(e.row["intensity"]),
        Función: FUNCTION_LABEL[str(e.row["inferred_function"])] ?? "",
        Entorno: ENVIRONMENT_LABEL[str(e.row["environment"])] ?? "",
      })),
    },
    {
      kind: "SLEEP",
      rows: of("SLEEP").map((e) => ({
        Inicio: dateTime(str(e.row["sleep_start"])),
        Fin: dateTime(str(e.row["sleep_end"])),
        Despertares: val(e.row["awakenings"]),
        Calidad: val(e.row["quality"]),
        Notas: str(e.row["notes"]),
      })),
    },
    {
      kind: "MEAL",
      rows: of("MEAL").map((e) => ({
        "Fecha y hora": dateTime(e.at),
        Toma: str(e.row["meal_type"]),
        Alimentos: str(e.row["food_description"]),
        "% comido": val(e.row["amount_eaten_percentage"]),
        "Rechazo sensorial": str(e.row["sensory_rejection"]),
      })),
    },
    {
      kind: "SPHINCTER",
      rows: of("SPHINCTER").map((e) => ({
        "Fecha y hora": dateTime(e.at),
        Tipo: SPHINCTER_TYPE[str(e.row["type"])] ?? "",
        Lugar: SPHINCTER_LOCATION[str(e.row["location"])] ?? "",
        Iniciativa: SPHINCTER_INITIATIVE[str(e.row["initiative"])] ?? "",
        Bristol: val(e.row["bristol_scale"]),
        Notas: str(e.row["notes"]),
      })),
    },
    {
      kind: "MEDICATION",
      rows: of("MEDICATION").map((e) => ({
        "Fecha y hora": dateTime(e.at),
        Medicación: str(e.row["medication_name"]),
        Dosis: str(e.row["dose"]),
        "Efectos secundarios": str(e.row["side_effects"]),
      })),
    },
    {
      kind: "PERIOD",
      rows: [...of("PERIOD")].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).map((e) => ({
        "Fecha y hora": dateTime(e.at),
        Fase: PERIOD_PHASE[str(e.row["phase"])] ?? "",
        ...periodBounds(entries, e.at),
        "Días desde la menstruación anterior":
          e.row["phase"] === "START" && cycles.get(e.at) != null ? String(cycles.get(e.at)) : "",
        "Días sin regla antes": gaps.get(e.at) != null ? String(gaps.get(e.at)) : "",
        Sangrado: PERIOD_FLOW[str(e.row["flow"])] ?? "",
        Dolor: val(e.row["pain"]),
        "Estado de ánimo": str(e.row["mood"]),
        "Medicamento para el dolor": str(e.row["pain_medication"]),
        Notas: str(e.row["notes"]),
      })),
    },
    {
      kind: "HEALTH",
      rows: of("HEALTH").map((e) => ({
        "Fecha y hora": dateTime(e.at),
        "Fiebre (ºC)": val(e.row["fever"]),
        "Medicación administrada": str(e.row["medication"]),
        Notas: str(e.row["notes"]),
      })),
    },
    {
      kind: "ILLNESS",
      rows: of("ILLNESS").map((e) => ({
        Enfermedad: str(e.row["illness"]),
        "Fecha y hora": dateTime(e.at),
        "Día de la enfermedad": PERIOD_PHASE[str(e.row["phase"])] ?? "Episodio",
        Inicio: e.row["phase"] && e.row["phase"] !== "START" ? "" : dateTime(str(e.row["illness_start"])),
        Fin: (() => { const ep = illnessEpisodeOf(e); return ep?.end ? new Date(`${ep.end}T12:00:00`).toLocaleDateString("es-ES") : "En curso"; })(),
        "Duración (días)": (() => { const ep = illnessEpisodeOf(e); return ep ? durationDays(ep.start, ep.end ?? "") : ""; })(),
        "Fiebre (ºC)": val(e.row["fever"]),
        Síntomas: str(e.row["symptoms"]),
        "Medicamentos tomados": str(e.row["medication"]),
        Notas: str(e.row["notes"]),
      })),
    },
  ];

  return sheets.filter((s) => s.rows.length > 0);
}

type XLSXModule = typeof import("xlsx");
/** Hoja con el nombre de la persona arriba y la tabla debajo. */
function withTitle(XLSX: XLSXModule, title: string, rows: Record<string, string>[]) {
  const ws = XLSX.utils.aoa_to_sheet([[title], [`Generado el ${new Date().toLocaleDateString("es-ES")}`], []]);
  XLSX.utils.sheet_add_json(ws, rows, { origin: "A4" });
  return ws;
}

export function fileBase(patientName: string) {
  const day = new Date().toISOString().slice(0, 10);
  return `TEAcoge-${patientName.replace(/\s+/g, "-")}-${day}`;
}

async function buildExcelBlob(patientName: string, entries: TimelineEntry[]) {
  const sheets = buildSheets(entries);
  if (!sheets.length) throw new Error("No hay registros que exportar");
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  for (const sheet of sheets) {
    XLSX.utils.book_append_sheet(
      book,
      withTitle(XLSX, `${patientName} · ${KIND_LABEL[sheet.kind]}`, sheet.rows),
      KIND_LABEL[sheet.kind].slice(0, 31),
    );
  }
  const data = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Blob([data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

async function buildPdfBlob(patientName: string, entries: TimelineEntry[]) {
  const sheets = buildSheets(entries);
  if (!sheets.length) throw new Error("No hay registros que exportar");
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
  const margin = 40;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  const header = pdfHeader([[`TEAcoge · ${patientName}`, 18, true], [`Informe generado el ${new Date().toLocaleDateString("es-ES")}`, 10, false]]);
  let y = header(doc, margin, margin, width);

  y = drawCombinedChart(doc, entries, margin, y, width, header);

  for (const sheet of sheets) {
    const cols = Object.keys(sheet.rows[0] ?? {}).filter((k) => sheet.rows.some((r) => r[k]));
    y = await pdfTable(doc, y, KIND_LABEL[sheet.kind], cols, sheet.rows.map((r) => cols.map((c) => r[c] ?? "")));
  }

  return doc.output("blob") as Blob;
}

type Pdf = InstanceType<typeof import("jspdf").jsPDF>;

/** Gráficas del PDF: combinada, panel por ficha y calendario de intensidad. */
export function drawCombinedChart(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number, header?: PdfHeader) {
  return drawModernCharts(doc, entries, x, y, width, header);
}

export type PdfHeader = (doc: Pdf, x: number, y: number, width: number) => number;
/** Escribe líneas de cabecera [texto, tamaño, negrita] y devuelve la y siguiente. */
export function pdfHeader(lines: [string, number, boolean][]): PdfHeader {
  return (doc, x, y) => {
    for (const [text, size, bold] of lines) {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(size);
      doc.text(text, x, y);
      y += size + 5;
    }
    doc.setFont("helvetica", "normal");
    return y + 10;
  };
}

export type ExportFormat = "excel" | "pdf";

export async function buildExportFile(
  format: ExportFormat,
  patientName: string,
  entries: TimelineEntry[],
) {
  const blob =
    format === "excel" ? await buildExcelBlob(patientName, entries) : await buildPdfBlob(patientName, entries);
  const name = `${fileBase(patientName)}.${format === "excel" ? "xlsx" : "pdf"}`;
  return { blob, name };
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportFile(
  format: ExportFormat,
  patientName: string,
  entries: TimelineEntry[],
) {
  const { blob, name } = await buildExportFile(format, patientName, entries);
  download(blob, name);
  return name;
}

export async function exportExcel(patientName: string, entries: TimelineEntry[]) {
  await exportFile("excel", patientName, entries);
}

export async function exportPdf(patientName: string, entries: TimelineEntry[]) {
  await exportFile("pdf", patientName, entries);
}


/* ---------- Pauta de medicación ---------- */

type MedPlanRow = {
  medication_name: string;
  dose: string | null;
  schedule_time: string | null;
  administration_route?: string | null;
  start_date: string | null;
  end_date: string | null;
  side_effects: string | null;
  notes: string | null;
};

const planRows = (rows: MedPlanRow[]) =>
  rows.map((r) => ({
    Medicamento: r.medication_name,
    Cantidad: r.dose ?? "",
    Hora: r.schedule_time ?? "",
    "Cómo se administra": r.administration_route ?? "",
    Alta: r.start_date ? new Date(`${r.start_date}T12:00:00`).toLocaleDateString("es-ES") : "",
    Retirada: r.end_date ? new Date(`${r.end_date}T12:00:00`).toLocaleDateString("es-ES") : "",
    "Efectos secundarios": r.side_effects ?? "",
    Notas: r.notes ?? "",
  }));

/** Cuadrante de la pauta: una fila por hora y una fila «Sin hora». */
export function planGrid(rows: MedPlanRow[]) {
  const { medicines, entries } = buildPlanTable(rows);
  const head = ["Hora", ...medicines];
  const body = entries.map((entry) => [
    entry.label,
    ...entry.cells.map((cell) => cell?.dose ?? ""),
  ]);
  return { head, body };
}

export async function exportMedicationPlan(
  format: ExportFormat,
  patientName: string,
  rows: MedPlanRow[],
) {
  if (!rows.length) throw new Error("No hay medicación que exportar");
  const base = `TEAcoge-medicacion-${patientName.replace(/\s+/g, "-")}-${new Date().toISOString().slice(0, 10)}`;
  const { head, body } = planGrid(rows);

  if (format === "excel") {
    const XLSX = await import("xlsx");
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([[`Medicación · ${patientName}`], [`Generado el ${new Date().toLocaleDateString("es-ES")}`], [], head, ...body]),
      "Cuadrante",
    );
    XLSX.utils.book_append_sheet(book, withTitle(XLSX, `Medicación · ${patientName}`, planRows(rows)), "Detalle");
    const data = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    download(
      new Blob([data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `${base}.xlsx`,
    );
    return `${base}.xlsx`;
  }

  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
  const margin = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(`Medicación · ${patientName}`, margin, y);
  y += 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Generado el ${new Date().toLocaleDateString("es-ES")}`, margin, y);
  y += 24;

  void pageWidth;
  y = await pdfTable(doc, y, "Cuadrante", head, body);
  const detail = planRows(rows);
  const cols = Object.keys(detail[0] ?? {});
  y = await pdfTable(doc, y, "Detalle", cols, detail.map((r) => cols.map((c) => (r as Record<string, string>)[c] ?? "")));

  download(doc.output("blob") as Blob, `${base}.pdf`);
  return `${base}.pdf`;
}
