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

type Sheet = { kind: LogKind; rows: Record<string, string>[] };

export function buildSheets(entries: TimelineEntry[]): Sheet[] {
  const of = (kind: LogKind) => entries.filter((e) => e.kind === kind);

  const cycles = new Map(periodCycles(entries).map((c) => [c.at, c.daysSincePrevious]));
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
      rows: of("PERIOD").map((e) => ({
        "Fecha y hora": dateTime(str(e.row["period_start"])),
        Fase: PERIOD_PHASE[str(e.row["phase"])] ?? "",
        "Días desde la menstruación anterior":
          e.row["phase"] === "START" && cycles.get(e.at) != null ? String(cycles.get(e.at)) : "",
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
        Inicio: dateTime(str(e.row["illness_start"])),
        Fin: dateTime(str(e.row["illness_end"])),
        "Fiebre (ºC)": val(e.row["fever"]),
        Síntomas: str(e.row["symptoms"]),
        "Medicamentos tomados": str(e.row["medication"]),
        Notas: str(e.row["notes"]),
      })),
    },
    {
      kind: "PICTOGRAM",
      rows: of("PICTOGRAM").map((e) => ({
        "Fecha y hora": dateTime(e.at),
        Pictograma: str(e.row["label"]),
        Mensaje: str(e.row["phrase"]),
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
      y += size + 4;
    }
  };

  line(`TEAcoge · ${patientName}`, 18, true);
  line(`Informe generado el ${new Date().toLocaleDateString("es-ES")}`, 10);
  y += 8;

  y = drawCombinedChart(doc, entries, margin, y, width);

  const cyc = periodCycles(entries);
  if (cyc.length) {
    line("Días entre menstruaciones", 14, true);
    for (const c of cyc)
      line(
        `• Inicio ${new Date(c.at).toLocaleDateString("es-ES")}: ${c.daysSincePrevious != null ? `${c.daysSincePrevious} días desde la anterior` : "primera registrada"}`,
        10,
      );
    const gaps = cyc.map((c) => c.daysSincePrevious).filter((n): n is number => n != null);
    if (gaps.length) line(`Media: ${Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)} días`, 10, true);
    y += 6;
  }

  for (const sheet of sheets) {
    y += 6;
    line(KIND_LABEL[sheet.kind], 14, true);
    for (const row of sheet.rows) {
      const text = Object.entries(row)
        .filter(([, v]) => v !== "")
        .map(([k, v]) => `${k}: ${v}`)
        .join(" · ");
      line(`• ${text}`, 10);
    }
    y += 4;
  }

  return doc.output("blob") as Blob;
}

type Pdf = InstanceType<typeof import("jspdf").jsPDF>;

/** Gráfico conjunto: barras azules enfermedad, verdes esfínteres, rojas conducta y línea roja clara menstruación. */
export function drawCombinedChart(doc: Pdf, entries: TimelineEntry[], x: number, y: number, width: number) {
  const byDay = new Map<string, { ABC: number; SPHINCTER: number; ILLNESS: number; PERIOD: number | null }>();
  const flowLevel: Record<string, number> = { LIGHT: 1, MEDIUM: 2, HEAVY: 3 };
  for (const e of entries) {
    if (!["ABC", "SPHINCTER", "ILLNESS", "PERIOD"].includes(e.kind)) continue;
    const d = e.at.slice(0, 10);
    const p = byDay.get(d) ?? { ABC: 0, SPHINCTER: 0, ILLNESS: 0, PERIOD: null };
    if (e.kind === "PERIOD") p.PERIOD = Math.max(p.PERIOD ?? 0, flowLevel[str(e.row["flow"])] ?? 0);
    else p[e.kind as "ABC" | "SPHINCTER" | "ILLNESS"] += 1;
    byDay.set(d, p);
  }
  const days = [...byDay.keys()].sort().slice(-40);
  if (!days.length) return y;
  const height = 150;
  const max = Math.max(3, ...days.map((d) => { const p = byDay.get(d); return p ? Math.max(p.ABC, p.SPHINCTER, p.ILLNESS) : 0; }));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Gráfico de registros", x, y);
  y += 12;
  const top = y;
  const bottom = top + height;
  doc.setDrawColor(200);
  doc.setLineWidth(0.5);
  for (let i = 0; i <= max; i += Math.max(1, Math.ceil(max / 4))) {
    const yy = bottom - (i / max) * height;
    doc.line(x + 18, yy, x + width, yy);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text(String(i), x, yy + 2);
  }
  const plotX = x + 22;
  const slot = (width - 22) / days.length;
  const bw = Math.max(1.5, (slot * 0.8) / 3);
  const colors: [string, [number, number, number]][] = [
    ["ILLNESS", [58, 143, 216]],
    ["SPHINCTER", [47, 174, 122]],
    ["ABC", [214, 64, 69]],
  ];
  const linePts: [number, number][] = [];
  days.forEach((d, i) => {
    const p = byDay.get(d);
    if (!p) return;
    const sx = plotX + i * slot + slot * 0.1;
    colors.forEach(([k, rgb], j) => {
      const v = p[k as "ABC"];
      if (!v) return;
      const h = (v / max) * height;
      doc.setFillColor(...rgb);
      doc.rect(sx + j * bw, bottom - h, bw, h, "F");
    });
    if (p.PERIOD != null) linePts.push([plotX + i * slot + slot / 2, bottom - (p.PERIOD / 3) * height]);
    if (days.length <= 20 || i % Math.ceil(days.length / 20) === 0) {
      doc.setFontSize(6);
      doc.setTextColor(90);
      doc.text(`${d.slice(8, 10)}/${d.slice(5, 7)}`, plotX + i * slot + slot / 2, bottom + 8, { align: "center" });
      doc.setTextColor(0);
    }
  });
  doc.setDrawColor(235, 140, 145);
  doc.setLineWidth(2);
  for (let i = 1; i < linePts.length; i++) {
    const previous = linePts[i - 1];
    const current = linePts[i];
    if (previous && current) doc.line(previous[0], previous[1], current[0], current[1]);
  }
  doc.setFillColor(235, 140, 145);
  for (const [px, py] of linePts) doc.circle(px, py, 2, "F");
  doc.setLineWidth(0.5);
  doc.setDrawColor(0);
  y = bottom + 20;
  const legend: [string, [number, number, number]][] = [
    ["Enfermedad", [58, 143, 216]],
    ["Esfínteres", [47, 174, 122]],
    ["Conducta", [214, 64, 69]],
    ["Menstruación (sangrado 1-3)", [235, 140, 145]],
  ];
  let lx = x;
  doc.setFontSize(8);
  for (const [label, rgb] of legend) {
    doc.setFillColor(...rgb);
    doc.rect(lx, y - 6, 8, 8, "F");
    doc.text(label, lx + 11, y);
    lx += doc.getTextWidth(label) + 26;
  }
  return y + 18;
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

const SLOT_ORDER = ["Mañana", "Mediodía", "Tarde", "Media tarde", "Noche"];
/** Ordena franjas (Mañana, Mediodía…) y horas concretas en orden del día. */
export function compareSlots(a: string, b: string) {
  const rank = (t: string) => {
    const i = SLOT_ORDER.indexOf(t);
    if (i >= 0) return [8, 13, 16, 18, 21][i]! * 60;
    const m = /^(\d{1,2}):(\d{2})/.exec(t);
    return m ? Number(m[1]) * 60 + Number(m[2]) : 9999;
  };
  return rank(a) - rank(b) || a.localeCompare(b);
}

function planGrid(rows: MedPlanRow[]) {
  const medicines = [...new Set(rows.map((r) => r.medication_name))];
  const times = [...new Set(rows.map((r) => r.schedule_time).filter((t): t is string => Boolean(t)))].sort(compareSlots);
  const head = ["Hora", ...medicines];
  const body = times.map((time) => [
    time,
    ...medicines.map(
      (m) => rows.find((r) => r.medication_name === m && r.schedule_time === time)?.dose ?? "",
    ),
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
  const doc = new jsPDF({ unit: "pt", format: "a4" });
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

  const colWidth = (pageWidth - margin * 2) / head.length;
  const cell = (text: string, col: number, bold: boolean) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(9);
    doc.text(doc.splitTextToSize(text, colWidth - 6) as string[], margin + col * colWidth + 2, y);
  };

  head.forEach((h, i) => cell(h, i, true));
  y += 18;
  for (const line of body) {
    if (y > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      y = margin;
    }
    line.forEach((value, i) => cell(value || "—", i, i === 0));
    y += 16;
  }

  y += 18;
  for (const row of planRows(rows)) {
    if (y > doc.internal.pageSize.getHeight() - margin - 30) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(row.Medicamento, margin, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const detail = `Cantidad: ${row.Cantidad || "—"} · Hora: ${row.Hora || "—"} · Vía: ${row["Cómo se administra"] || "—"} · Alta: ${row.Alta || "—"} · Retirada: ${row.Retirada || "—"} · Efectos: ${row["Efectos secundarios"] || "—"} · Notas: ${row.Notas || "—"}`;
    for (const part of doc.splitTextToSize(detail, pageWidth - margin * 2) as string[]) {
      doc.text(part, margin, y);
      y += 12;
    }
    y += 6;
  }

  download(doc.output("blob") as Blob, `${base}.pdf`);
  return `${base}.pdf`;
}
