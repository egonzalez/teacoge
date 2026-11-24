import { useState } from "react";
import { CalendarPlus, Download, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { buildReminderCalendar, downloadReminderCalendar } from "@/lib/reminderCalendar";
import type { Reminder } from "@/lib/reminders";

export function ReminderCalendarButton({ reminders, patientName }: { reminders: Reminder[]; patientName: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant="outline" onClick={() => setOpen(true)} disabled={!reminders.length}><CalendarPlus className="size-4" />Añadir al calendario</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent aria-describedby="calendar-import-info" className="modal-panel left-0 top-0 z-[150] flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col justify-start overflow-y-auto rounded-none border-0 bg-background sm:rounded-none [&>button:last-child]:hidden">
        <div className="sticky top-0 z-10 flex items-center gap-2 bg-background"><DialogTitle className="min-w-0 flex-1">Recordatorios en el calendario</DialogTitle><DialogClose asChild><Button variant="ghost" size="icon" aria-label="Cerrar"><X className="size-4" /></Button></DialogClose></div>
        <div id="calendar-import-info" className="space-y-3 text-sm">
          <p>Descarga el archivo y ábrelo con una aplicación de calendario que admita archivos .ics. Si tu calendario no permite abrirlo directamente, utiliza su opción de importar.</p>
          <p>Se incluyen los recordatorios activos con próximas fechas, sus horas y repeticiones. El archivo solicita un aviso a la hora del recordatorio: revisa el aviso de cada evento y permite las notificaciones del calendario.</p>
          <p>Una vez importados, los avisos los gestiona el calendario, aunque TEAcoge esté cerrada. Su funcionamiento depende de los ajustes del calendario y del teléfono.</p>
          <p>No hay sincronización automática: si cambias o borras un recordatorio en TEAcoge, actualízalo también en el calendario. Importarlo de nuevo puede duplicar eventos.</p>
          <p className="text-ink-soft">El archivo contiene nombres y textos de los recordatorios. Elige un calendario local si no quieres que su aplicación los sincronice con otros servicios.</p>
        </div>
        <div><Button onClick={() => {
          const result = buildReminderCalendar(reminders, patientName);
          if (!result.count) { toast.error("No hay recordatorios activos con próximas fechas"); return; }
          downloadReminderCalendar(result.content);
          toast.success(`Archivo descargado con ${result.count} recordatorios; impórtalo en tu calendario`);
        }}><Download className="size-4" />Descargar para el calendario</Button></div>
      </DialogContent>
    </Dialog>
  </>;
}