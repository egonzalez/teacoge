import {
  ENVIRONMENT_LABEL,
  FUNCTION_LABEL,
  KIND_LABEL,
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
  ];

  return sheets.filter((s) => s.rows.length > 0);
}

export function fileBase(patientName: string) {
  const day = new Date().toISOString().slice(0, 10);
  return `TEA-ABALog-${patientName.replace(/\s+/g, "-")}-${day}`;
}

async function buildExcelBlob(entries: TimelineEntry[]) {
  const sheets = buildSheets(entries);
  if (!sheets.length) throw new Error("No hay registros que exportar");
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  for (const sheet of sheets) {
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.json_to_sheet(sheet.rows),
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

  line(`TEA ABALog · ${patientName}`, 18, true);
  line(`Informe generado el ${new Date().toLocaleDateString("es-ES")}`, 10);
  y += 8;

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

export type ExportFormat = "excel" | "pdf";

export async function buildExportFile(
  format: ExportFormat,
  patientName: string,
  entries: TimelineEntry[],
) {
  const blob =
    format === "excel" ? await buildExcelBlob(entries) : await buildPdfBlob(patientName, entries);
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

export async function shareFile(
  format: ExportFormat,
  patientName: string,
  entries: TimelineEntry[],
  channel: "email" | "whatsapp",
) {
  const { blob, name } = await buildExportFile(format, patientName, entries);
  const file = new File([blob], name, { type: blob.type });
  const text = `Registros de ${patientName} (TEA ABALog)`;

  const nav = navigator as Navigator & {
    canShare?: (d: { files?: File[] }) => boolean;
    share?: (d: { files?: File[]; title?: string; text?: string }) => Promise<void>;
  };

  // En Android, varias aplicaciones descartan el adjunto cuando Web Share recibe
  // texto y archivos a la vez. Compartimos solo el archivo para conservarlo.
  if (nav.share) {
    try {
      if (!nav.canShare || nav.canShare({ files: [file] })) {
        await nav.share({ files: [file] });
        return "shared" as const;
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") throw err;
    }
  }

  // Sin hoja de compartir (normalmente en ordenador) no se puede adjuntar:
  // descargamos el archivo y abrimos el mensaje para adjuntarlo a mano.
  download(blob, name);
  const body = `${text}. Adjunta el archivo descargado: ${name}`;
  const url =
    channel === "email"
      ? `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(body)}`
      : `https://wa.me/?text=${encodeURIComponent(body)}`;
  window.open(url, "_blank");
  return "fallback" as const;
}


export async function exportExcel(patientName: string, entries: TimelineEntry[]) {
  await exportFile("excel", patientName, entries);
}

export async function exportPdf(patientName: string, entries: TimelineEntry[]) {
  await exportFile("pdf", patientName, entries);
}

