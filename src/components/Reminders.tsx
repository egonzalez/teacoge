import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import { ReminderCalendarButton } from "@/components/ReminderCalendarButton";
import { Time24Input } from "@/components/SpanishDateTimeInput";
import { useMedicationPlan } from "@/hooks/useMedicationPlan";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";
import { isParentProfile } from "@/lib/parentAccess";
import { useReminders } from "@/hooks/useReminders";
import { supabase } from "@/integrations/supabase/client";
import {
  REMINDER_KIND,
  WEEKDAYS,
  askNotifications,
  formatNext,
  nextOccurrence,
  notificationsState,
  weekdaysLabel,
  type Reminder,
} from "@/lib/reminders";

const emptyDraft = {
  title: "",
  kind: "ROUTINE",
  time_of_day: "",
  weekdays: [0, 1, 2, 3, 4, 5, 6] as number[],
  note: "",
};

type Draft = typeof emptyDraft;

export function RemindersDialog({
  patientId,
  patientName,
  canManage = true,
  onClose,
}: {
  patientId: string;
  patientName: string;
  canManage?: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { role, relation } = useProfileIdentity(user?.id);
  const parent = isParentProfile(role, relation);
  const reminders = useReminders(patientId);
  const plan = useMedicationPlan(patientId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [permission, setPermission] = useState(() => notificationsState());

  const rows = reminders.data ?? [];
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["reminders", patientId] });
    void qc.invalidateQueries({ queryKey: ["reminders-all"] });
  };

  const save = async () => {
    if (!draft) return;
    if (!draft.title.trim()) {
      toast.error("Escribe para qué es el recordatorio");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(draft.time_of_day)) {
      toast.error("Indica la hora en formato 24 h (por ejemplo 08:30)");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("reminders").insert({
      patient_id: patientId,
      title: draft.title.trim(),
      kind: draft.kind,
      time_of_day: draft.time_of_day,
      weekdays: draft.weekdays.length ? draft.weekdays : [0, 1, 2, 3, 4, 5, 6],
      note: draft.note.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraft(null);
    refresh();
    toast.success("Recordatorio guardado");
  };

  const toggle = async (r: Reminder) => {
    const { error } = await supabase
      .from("reminders")
      .update({ enabled: !r.enabled })
      .eq("id", r.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
  };

  const remove = async (r: Reminder) => {
    const { error } = await supabase.from("reminders").delete().eq("id", r.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
    toast.success("Recordatorio borrado");
  };

  const fromPlan = async () => {
    if (!parent) return;
    const times = (plan.data ?? []).filter((p) => /^\d{1,2}:\d{2}/.test(p.schedule_time ?? ""));
    if (!times.length) {
      toast.error("No hay medicación con hora en la pauta");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("reminders").insert(
      times.map((p) => ({
        patient_id: patientId,
        title: `${p.medication_name}${p.dose ? ` · ${p.dose}` : ""}`,
        kind: "MEDICATION",
        time_of_day: (p.schedule_time ?? "").slice(0, 5),
        weekdays: [0, 1, 2, 3, 4, 5, 6],
      })),
    );
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
    toast.success("Recordatorios creados desde la medicación");
  };

  const enableAlerts = async () => {
    const result = await askNotifications();
    if (result === "unsupported") {
      toast.error("Este teléfono o navegador no permite avisos");
      return;
    }
    setPermission(result);
    if (result === "granted") toast.success("Avisos activados en este dispositivo");
    else toast.error("Los avisos están bloqueados en los ajustes del navegador");
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="card-note modal-panel w-full max-w-lg p-4"
        >
          <div className="flex items-center gap-2">
            <BellRing className="size-5 shrink-0 text-coral" />
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl leading-tight">Recordatorios de {patientName}</h2>
              <p className="text-[13px] text-ink-soft">
                Avisos en el teléfono para medicación, comidas y rutinas.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
            >
              <X className="size-4" />
            </button>
          </div>

          {permission !== "granted" && (
            <button
              type="button"
              onClick={enableAlerts}
              className="mt-3 w-full rounded-2xl bg-coral py-3 text-[15px] font-bold text-coral-ink"
            >
              Activar avisos en este dispositivo
            </button>
          )}
          {permission === "granted" && (
            <p className="mt-3 rounded-2xl bg-canvas p-3 text-[13px] text-ink-soft">
              Avisos activados mientras la aplicación esté abierta. No están disponibles con la aplicación cerrada.
            </p>
          )}

          <div className="mt-3"><ReminderCalendarButton reminders={rows} patientName={patientName} /></div>
          {reminders.isLoading && <div className="mt-3 h-20 animate-pulse rounded-2xl bg-canvas" />}

          {!reminders.isLoading && rows.length === 0 && (
            <p className="mt-3 rounded-2xl bg-canvas p-3 text-[14px] text-ink-soft">
              Todavía no hay recordatorios.
            </p>
          )}

          <div className="mt-3 grid gap-2">
            {rows.map((r) => {
              const next = nextOccurrence(r);
              return (
                <div key={r.id} className="flex items-center gap-2 rounded-2xl bg-canvas p-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[15px] font-extrabold leading-tight">
                      {r.time_of_day} · {r.title}
                    </p>
                    <p className="text-[12px] text-ink-soft">
                      {REMINDER_KIND[r.kind] ?? "Recordatorio"} · {r.scheduled_date ? r.scheduled_date.split("-").reverse().join("/") : weekdaysLabel(r.weekdays)} ·{" "}
                      {r.enabled ? formatNext(next) : "desactivado"}
                    </p>
                    {r.note && <p className="text-[12px] text-ink-soft">{r.note}</p>}
                  </div>
                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => void toggle(r)}
                        className={`rounded-xl px-3 py-2 text-[13px] font-bold ${
                          r.enabled ? "bg-coral text-coral-ink" : "bg-cream"
                        }`}
                      >
                        {r.enabled ? "Activo" : "Pausado"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(r)}
                        aria-label="Borrar recordatorio"
                        className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {canManage && !draft && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setDraft({ ...emptyDraft })}
                className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[15px] font-bold text-coral-ink"
              >
                <Plus className="size-4" />
                Nuevo recordatorio
              </button>
              {parent && <button
                type="button"
                onClick={() => void fromPlan()}
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-2xl bg-canvas py-3 text-[15px] font-bold"
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Crear desde la medicación
              </button>}
            </div>
          )}

          {canManage && draft && (
            <div className="mt-3 grid gap-2 rounded-2xl bg-canvas p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                    Tipo
                  </span>
                  <select
                    value={draft.kind}
                    onChange={(e) => setDraft({ ...draft, kind: e.target.value, title: "" })}
                    className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                  >
                    {Object.entries(REMINDER_KIND).filter(([v]) => parent || v !== "MEDICATION").map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                    Hora
                  </span>
                  <Time24Input
                    value={draft.time_of_day}
                    onChange={(v) => setDraft({ ...draft, time_of_day: v })}
                    className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                  />
                </label>
              </div>
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  {draft.kind === "MEDICATION" ? "Medicación" : "Recordar"}
                </span>
                {draft.kind === "MEDICATION" && (plan.data ?? []).length > 0 ? (
                  <select
                    value={draft.title}
                    onChange={(e) => {
                      const selected = (plan.data ?? []).find(
                        (p) => `${p.medication_name}${p.dose ? ` · ${p.dose}` : ""}` === e.target.value,
                      );
                      setDraft({
                        ...draft,
                        title: e.target.value,
                        time_of_day: selected?.schedule_time?.slice(0, 5) ?? draft.time_of_day,
                      });
                    }}
                    className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                  >
                    <option value="">Elige de la pauta</option>
                    {[...new Set((plan.data ?? []).map((p) => `${p.medication_name}${p.dose ? ` · ${p.dose}` : ""}`))].map((label) => (
                      <option key={label} value={label}>{label}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    placeholder={draft.kind === "MEDICATION" ? "Nombre de la medicación" : "Por ejemplo: merendar"}
                    className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                  />
                )}
              </label>
              <div className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Días
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((d) => {
                    const on = draft.weekdays.includes(d.v);
                    return (
                      <button
                        key={d.v}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            weekdays: on
                              ? draft.weekdays.filter((x) => x !== d.v)
                              : [...draft.weekdays, d.v],
                          })
                        }
                        className={`size-9 rounded-xl text-[13px] font-bold ${
                          on ? "bg-coral text-coral-ink" : "bg-cream"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Nota (opcional)
                </span>
                <input
                  value={draft.note}
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="rounded-2xl bg-cream py-3 text-[15px] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[15px] font-bold text-coral-ink"
                >
                  {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                  Guardar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
