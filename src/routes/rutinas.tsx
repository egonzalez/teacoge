import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { Time24Input } from "@/components/SpanishDateTimeInput";
import { useReminders } from "@/hooks/useReminders";
import { supabase } from "@/integrations/supabase/client";
import { patientKinds } from "@/lib/logs";
import {
  REMINDER_KIND,
  ROUTINE_KINDS,
  WEEKDAYS,
  askNotifications,
  formatNext,
  nextOccurrence,
  notificationsState,
  weekdaysLabel,
  type Reminder,
} from "@/lib/reminders";

export const Route = createFileRoute("/rutinas")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Rutinas diarias · TEAcoge" },
      {
        name: "description",
        content:
          "Define los horarios diarios de conductas, descanso y menstruación. Los avisos se sincronizan con los recordatorios del dispositivo.",
      },
      { property: "og:title", content: "Rutinas diarias · TEAcoge" },
      {
        property: "og:description",
        content: "Horarios de conducta, descanso y menstruación con avisos en el dispositivo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RoutinesPage,
});

export default function RoutinesPage() {
  return (
    <AppShell>
      {({ patient, canWrite }) => {
        const kinds = ROUTINE_KINDS.filter(
          (k) => k !== "PERIOD" || patientKinds(patient).includes("PERIOD"),
        );
        return (
          <Routines
            patientId={patient.id}
            patientName={patient.first_name}
            canWrite={canWrite}
            kinds={[...kinds]}
          />
        );
      }}
    </AppShell>
  );
}

const empty = {
  kind: "BEHAVIOR",
  title: "",
  time_of_day: "",
  weekdays: [1, 2, 3, 4, 5] as number[],
  note: "",
};

function Routines({
  patientId,
  patientName,
  canWrite,
  kinds,
}: {
  patientId: string;
  patientName: string;
  canWrite: boolean;
  kinds: string[];
}) {
  const qc = useQueryClient();
  const reminders = useReminders(patientId);
  const [draft, setDraft] = useState<typeof empty | null>(null);
  const [saving, setSaving] = useState(false);
  const [permission, setPermission] = useState(() => notificationsState());

  const rows = (reminders.data ?? []).filter((r) => kinds.includes(r.kind));
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["reminders", patientId] });
    void qc.invalidateQueries({ queryKey: ["reminders-all"] });
  };

  const save = async () => {
    if (!draft) return;
    if (!/^\d{2}:\d{2}$/.test(draft.time_of_day)) {
      toast.error("Indica la hora en formato 24 h (por ejemplo 08:30)");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("reminders").insert({
      patient_id: patientId,
      title: draft.title.trim() || (REMINDER_KIND[draft.kind] ?? "Rutina"),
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
    toast.success("Rutina guardada y sincronizada con los recordatorios");
  };

  const toggle = async (r: Reminder) => {
    const { error } = await supabase.from("reminders").update({ enabled: !r.enabled }).eq("id", r.id);
    if (error) toast.error(error.message);
    else refresh();
  };

  const remove = async (r: Reminder) => {
    const { error } = await supabase.from("reminders").delete().eq("id", r.id);
    if (error) toast.error(error.message);
    else {
      refresh();
      toast.success("Rutina borrada");
    }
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
    <>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl leading-tight sm:text-3xl">Rutinas diarias</h1>
          <p className="mt-1 text-[14px] text-ink-soft">
            Horarios de conducta, descanso y menstruación de {patientName}. Cada rutina avisa en el
            dispositivo igual que los recordatorios.
          </p>
        </div>
        <Link
          to="/"
          aria-label="Cerrar"
          className="grid size-9 shrink-0 place-items-center rounded-md bg-cream"
        >
          <X className="size-4" />
        </Link>
      </div>

      {permission !== "granted" && (
        <button
          type="button"
          onClick={() => void enableAlerts()}
          className="mt-3 w-full rounded-md bg-coral py-3 text-[15px] font-bold text-coral-ink"
        >
          Activar avisos en este dispositivo
        </button>
      )}

      {reminders.isLoading && <div className="card-note mt-4 h-32 animate-pulse" />}

      <div className="mt-4 grid gap-3">
        {kinds.map((kind) => {
          const list = rows.filter((r) => r.kind === kind);
          return (
            <div key={kind} className="card-note p-3">
              <div className="flex items-center gap-2">
                <BellRing className="size-4 shrink-0 text-coral" />
                <h2 className="min-w-0 flex-1 text-[15px] font-extrabold">
                  {REMINDER_KIND[kind] ?? kind}
                </h2>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...empty, kind })}
                    aria-label={`Añadir rutina de ${REMINDER_KIND[kind] ?? kind}`}
                    className="grid size-8 shrink-0 place-items-center rounded-md bg-coral text-coral-ink"
                  >
                    <Plus className="size-4" strokeWidth={3} />
                  </button>
                )}
              </div>

              {list.length === 0 ? (
                <p className="mt-2 text-[13px] text-ink-soft">Todavía no hay horarios.</p>
              ) : (
                <div className="mt-2 grid gap-2">
                  {list.map((r) => (
                    <div key={r.id} className="flex items-center gap-2 rounded-md bg-canvas p-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[15px] font-extrabold leading-tight">
                          {r.time_of_day} · {r.title}
                        </p>
                        <p className="text-[12px] text-ink-soft">
                          {weekdaysLabel(r.weekdays)} ·{" "}
                          {r.enabled ? formatNext(nextOccurrence(r)) : "desactivado"}
                        </p>
                        {r.note && <p className="text-[12px] text-ink-soft">{r.note}</p>}
                      </div>
                      {canWrite && (
                        <>
                          <button
                            type="button"
                            onClick={() => void toggle(r)}
                            className={`rounded-md px-3 py-2 text-[13px] font-bold ${
                              r.enabled ? "bg-coral text-coral-ink" : "bg-cream"
                            }`}
                          >
                            {r.enabled ? "Activa" : "Pausada"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void remove(r)}
                            aria-label="Borrar rutina"
                            className="grid size-9 shrink-0 place-items-center rounded-md bg-cream"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {canWrite && draft && (
        <div className="card-note mt-3 grid gap-2 p-3">
          <h2 className="text-[15px] font-extrabold">
            Nueva rutina de {REMINDER_KIND[draft.kind] ?? draft.kind}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Hora
              </span>
              <Time24Input
                value={draft.time_of_day}
                onChange={(v) => setDraft({ ...draft, time_of_day: v })}
                className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Qué recordar
              </span>
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder={
                  draft.kind === "SLEEP"
                    ? "Por ejemplo: hora de acostarse"
                    : draft.kind === "PERIOD"
                      ? "Por ejemplo: revisar higiene"
                      : "Por ejemplo: repasar la agenda"
                }
                className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
              />
            </label>
          </div>
          <div className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Días</span>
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
                    className={`size-9 rounded-md text-[13px] font-bold ${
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
              className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="rounded-md bg-cream py-3 text-[15px] font-bold"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-md bg-coral py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              Guardar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
