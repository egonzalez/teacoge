import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { ReminderCalendarButton } from "@/components/ReminderCalendarButton";
import { SpanishDateInput, Time24Input } from "@/components/SpanishDateTimeInput";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useReminders } from "@/hooks/useReminders";
import { supabase } from "@/integrations/supabase/client";
import { askNotifications, notificationsState, weekdaysLabel, type Reminder } from "@/lib/reminders";

export const Route = createFileRoute("/recordatorios")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Recordatorios · TEAcoge" },
    { name: "description", content: "Recordatorios por persona con fecha, hora, texto y avisos en el dispositivo." },
    { property: "og:title", content: "Recordatorios · TEAcoge" },
    { property: "og:description", content: "Organiza los recordatorios de cada persona con fecha y hora." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RemindersPage,
});

function RemindersPage() {
  return <AppShell>{({ patient, canWrite }) => <ReminderList key={patient.id} patientId={patient.id} patientName={patient.first_name} canWrite={canWrite} />}</AppShell>;
}

function ReminderList({ patientId, patientName, canWrite }: { patientId: string; patientName: string; canWrite: boolean }) {
  const query = useReminders(patientId);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<{ date: string; time: string; text: string; enabled: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [permission, setPermission] = useState<ReturnType<typeof notificationsState>>("default");
  useEffect(() => { setPermission(notificationsState()); }, []);
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["reminders", patientId] }), qc.invalidateQueries({ queryKey: ["reminders-all"] })]);
  };
  const enableAlerts = async () => {
    const value = await askNotifications();
    setPermission(value);
    if (value !== "granted") toast.error("No se han autorizado los avisos en este dispositivo");
  };
  const save = async () => {
    if (!draft) return;
    const at = new Date(`${draft.date}T${draft.time}:00`);
    if (!draft.date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time) || !Number.isFinite(at.getTime())) { toast.error("Indica una fecha y hora válidas"); return; }
    if (!draft.text.trim()) { toast.error("Escribe el texto del recordatorio"); return; }
    setSaving(true);
    const { error } = await supabase.from("reminders").insert({ patient_id: patientId, title: draft.text.trim(), kind: "OTHER", scheduled_date: draft.date, time_of_day: draft.time, weekdays: [], enabled: draft.enabled });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setDraft(null);
    await refresh();
    toast.success("Recordatorio guardado");
  };
  const toggle = async (r: Reminder) => {
    const { error } = await supabase.from("reminders").update({ enabled: !r.enabled }).eq("id", r.id);
    if (error) toast.error(error.message); else await refresh();
  };
  const remove = async (r: Reminder) => {
    if (!confirm("¿Borrar este recordatorio?")) return;
    const { error } = await supabase.from("reminders").delete().eq("id", r.id);
    if (error) toast.error(error.message); else await refresh();
  };
  const rows = [...(query.data ?? [])].sort((a, b) => `${a.scheduled_date ?? ""} ${a.time_of_day}`.localeCompare(`${b.scheduled_date ?? ""} ${b.time_of_day}`));
  return <div className="space-y-4">
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1"><h1 className="text-2xl font-bold">Recordatorios</h1><p className="text-[13px] text-ink-soft">{patientName}</p></div>
      <Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Cerrar"><X className="size-4" /></Link></Button>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {canWrite && <Button onClick={() => setDraft({ date: "", time: "", text: "", enabled: true })}><Plus className="size-4" />Nuevo recordatorio</Button>}
      {permission !== "granted" && <Button variant="outline" onClick={() => void enableAlerts()}><Bell className="size-4" />Activar avisos</Button>}
      <ReminderCalendarButton reminders={rows} patientName={patientName} />
    </div>
    <p className="text-[12px] text-ink-soft">Los avisos requieren permiso y la aplicación abierta; no están disponibles con la aplicación cerrada.</p>
    {draft && canWrite && <form className="grid gap-3 border-y border-border py-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h2 className="font-bold">Nuevo recordatorio</h2>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Fecha<SpanishDateInput value={draft.date} onChange={(date) => setDraft({ ...draft, date })} className="min-w-0 w-full rounded-md border border-border bg-card px-3 py-2 text-sm" /></label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">Hora<Time24Input value={draft.time} onChange={(time) => setDraft({ ...draft, time })} className="min-w-0 w-full rounded-md border border-border bg-card px-3 py-2 text-sm" /></label>
      </div>
      <label className="grid gap-1 text-sm font-semibold">Texto<Textarea value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} required /></label>
      <label className="flex items-center justify-between text-sm font-semibold">Aviso<Switch checked={draft.enabled} onCheckedChange={(enabled) => setDraft({ ...draft, enabled })} /></label>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setDraft(null)}>Cancelar</Button><Button type="submit" disabled={saving}>{saving && <Loader2 className="size-4 animate-spin" />}Guardar</Button></div>
    </form>}
    {query.isLoading && <Loader2 className="size-5 animate-spin" />}
    {!query.isLoading && !rows.length && <p className="text-sm text-ink-soft">Todavía no hay recordatorios.</p>}
    <div className="grid gap-2">{rows.map((r) => <div key={r.id} className="card-note flex items-start gap-3 p-3">
      {r.enabled ? <Bell className="mt-1 size-4 shrink-0 text-coral" /> : <BellOff className="mt-1 size-4 shrink-0 text-ink-soft" />}
      <div className="min-w-0 flex-1"><p className="text-[13px] font-bold">{r.scheduled_date ? r.scheduled_date.split("-").reverse().join("/") : weekdaysLabel(r.weekdays)} · {r.time_of_day.slice(0, 5)}</p><p className="break-words whitespace-pre-wrap text-sm">{r.title}</p>{r.note && <p className="break-words text-sm text-ink-soft">{r.note}</p>}</div>
      {canWrite && <div className="flex shrink-0 flex-col items-center gap-2"><Switch aria-label={`Aviso de ${r.title}`} checked={r.enabled} onCheckedChange={() => void toggle(r)} /><Button size="icon" variant="ghost" aria-label={`Borrar ${r.title}`} onClick={() => void remove(r)}><Trash2 className="size-4" /></Button></div>}
    </div>)}</div>
  </div>;
}
