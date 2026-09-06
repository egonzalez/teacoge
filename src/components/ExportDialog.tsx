import { useEffect, useRef, useState } from "react";
import { FileDown, Loader2, Sheet, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";

import { exportFile, type ExportFormat } from "@/lib/export";
import type { TimelineEntry } from "@/lib/logs";

export function ExportDialog({
  patientName,
  entries,
  onClose,
}: {
  patientName: string;
  entries: TimelineEntry[];
  onClose: () => void;
}) {
  const [format, setFormat] = useState<ExportFormat>("excel");
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      const res = await fn();
      if (res === "fallback") {
        toast.info("Este dispositivo no permite adjuntar automáticamente: se ha descargado el archivo, adjúntalo al mensaje.");
      } else {
        toast.success(ok);
      }
      onClose();
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      toast.error(err instanceof Error ? err.message : "No se pudo exportar");
    } finally {
      setBusy(false);
    }
  };


  const options: { id: ExportFormat; label: string; icon: typeof Sheet }[] = [
    { id: "excel", label: "Excel", icon: Sheet },
    { id: "pdf", label: "PDF", icon: FileDown },
  ];

  return (
    <ModalPortal>
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Exportar registros"
      className="fixed inset-0 z-[100] grid place-items-end overflow-y-auto bg-ink/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="card-note modal-panel w-full max-w-md p-5 outline-none"
      >
        <div className="flex items-center gap-2">
          <FileDown className="size-4 text-coral" />
          <p className="flex-1 font-display text-xl">Exportar registros</p>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
          >
            <X className="size-4" />
          </button>
        </div>

        <p className="mt-2 text-[13px] text-ink-soft">{patientName}</p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {options.map((o) => (
            <button
              key={o.id}
              onClick={() => setFormat(o.id)}
              aria-pressed={format === o.id}
              className={
                format === o.id
                  ? "flex items-center justify-center gap-2 rounded-2xl border-2 border-coral bg-coral/20 py-4 text-[15px] font-bold"
                  : "flex items-center justify-center gap-2 rounded-2xl border-2 border-ink/10 bg-canvas py-4 text-[15px] font-bold"
              }
            >
              <o.icon className="size-4 text-coral" />
              {o.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-2">
          <button
            disabled={busy}
            onClick={() =>
              run(() => exportFile(format, patientName, entries), "Archivo descargado")
            }
            className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
            Descargar
          </button>
        </div>

      </div>
    </div>
    </ModalPortal>
  );
}
