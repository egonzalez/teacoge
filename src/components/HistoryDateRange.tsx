import { useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function HistoryDateRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  const [open, setOpen] = useState(false);
  const selected: DateRange = { from: from ? parseISO(from) : undefined, ...(to ? { to: parseISO(to) } : {}) };
  return (
    <div className="grid gap-1.5 sm:col-span-2">
      <span className="text-[11px] font-bold text-ink-soft uppercase">Rango de fechas</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" aria-label="Seleccionar rango de fechas" className="h-auto min-h-11 justify-start gap-2 whitespace-normal py-2 text-left">
            <CalendarIcon className="size-4 shrink-0" />
            {from ? `${format(parseISO(from), "dd/MM/yyyy")}${to ? ` — ${format(parseISO(to), "dd/MM/yyyy")}` : " — Hasta…"}` : "Seleccionar rango de fechas"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="pointer-events-auto z-[160] w-auto max-w-[calc(100vw-24px)] p-0">
          <Calendar mode="range" locale={es} weekStartsOn={1} captionLayout="dropdown" formatters={{ formatMonthDropdown: (date) => format(date, "MMM", { locale: es }) }} labels={{ labelMonthDropdown: () => "Seleccionar mes", labelYearDropdown: () => "Seleccionar año", labelPrevious: () => "Mes anterior", labelNext: () => "Mes siguiente" }} selected={selected} {...(selected.from ? { defaultMonth: selected.from } : {})} onSelect={(range) => {
            onChange(range?.from ? format(range.from, "yyyy-MM-dd") : "", range?.to ? format(range.to, "yyyy-MM-dd") : "");
          }} className="pointer-events-auto" />
          <div className="flex justify-between gap-2 border-t border-border p-2">
            <Button variant="ghost" onClick={() => onChange("", "")}>Borrar</Button>
            <Button disabled={!from || !to} onClick={() => setOpen(false)}>Aplicar rango</Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}