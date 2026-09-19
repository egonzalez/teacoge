import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartPulse, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import { SpanishDateTimeInput } from "@/components/SpanishDateTimeInput";
import { supabase } from "@/integrations/supabase/client";
import { formatDay, formatTime } from "@/lib/logs";

type HealthLog = {
  id: string;
  timestamp: string;
  notes: string | null;
  fever: number | null;
  medication: string | null;
};

function toIso(local: string) {
  // local viene como "yyyy-mm-ddTHH:mm"
  return new Date(local).toISOString();
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function HealthSection({
  patientId,
  patientName,
  canWrite,
  onClose,
}: {
  patientId: string;
  patientName: string;
  canWrite: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [when, setWhen] = useState(() => toLocalInput(new Date().toISOString()));
  const [notes, setNotes] = useState("");
  const [fever, setFever] = useState("");
  const [medication, setMedication] = useState("");

  const logs = useQuery({
    queryKey: ["health-logs", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("health_logs")
        .select("id, timestamp, notes, fever, medication")
        .eq("patient_id", patientId)
        .order("timestamp", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as HealthLog[];
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sesión no válida");
      if (!when) throw new Error("Indica la fecha y la hora");
      const feverValue = fever.trim() ? Number(fever.replace(",", ".")) : null;
      if (feverValue !== null && (Number.isNaN(feverValue) || feverValue < 30 || feverValue > 45)) {
        throw new Error("La fiebre debe estar entre 30 y 45");
      }
      const { error } = await supabase.from("health_logs").insert({
        patient_id: patientId,
        timestamp: toIso(when),
        notes: notes.trim() || null,
        fever: feverValue,
        medication: medication.trim() || null,
        created_by: auth.user.id,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Registro de salud guardado");
      setNotes("");
      setFever("");
      setMedication("");
      setWhen(toLocalInput(new Date().toISOString()));
      setAdding(false);
      queryClient.invalidateQueries({ queryKey: ["health-logs", patientId] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo guardar"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("health_logs").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Registro eliminado");
      queryClient.invalidateQueries({ queryKey: ["health-logs", patientId] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo eliminar"),
  });

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="card-note modal-panel w-full max-w-md p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coral/15 text-coral">
                <HeartPulse className="size-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="break-words text-xl leading-tight">Salud</h2>
                <p className="text-[12px] text-ink-soft">{patientName}</p>
              </div>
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

          {canWrite && !adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-coral py-2.5 text-[14px] font-bold text-coral-ink"
            >
              <Plus className="size-4" strokeWidth={3} />
              Añadir registro de salud
            </button>
          )}

          {adding && (
            <div className="mt-3 grid gap-2.5 rounded-xl bg-cream p-3">
              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                  Fecha y hora
                </span>
                <SpanishDateTimeInput
                  value={when}
                  onChange={setWhen}
                  required
                  className="rounded-md bg-canvas px-3 py-2 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                  Fiebre (ºC, opcional)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="37,5"
                  value={fever}
                  onChange={(e) => setFever(e.target.value)}
                  className="rounded-md bg-canvas px-3 py-2 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                  Medicación administrada (opcional)
                </span>
                <input
                  type="text"
                  placeholder="Ej.: Paracetamol 500 mg"
                  value={medication}
                  onChange={(e) => setMedication(e.target.value)}
                  className="rounded-md bg-canvas px-3 py-2 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                  Notas (texto libre)
                </span>
                <textarea
                  rows={3}
                  placeholder="Ej.: Tos por la noche, buen apetito…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-md bg-canvas px-3 py-2 text-[15px] font-semibold outline-none"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="flex-1 rounded-xl bg-canvas py-2.5 text-[14px] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={add.isPending}
                  onClick={() => add.mutate()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-coral py-2.5 text-[14px] font-bold text-coral-ink disabled:opacity-60"
                >
                  {add.isPending && <Loader2 className="size-4 animate-spin" />}
                  Guardar
                </button>
              </div>
            </div>
          )}

          <div className="mt-3 space-y-2">
            {logs.isLoading && <div className="card-note h-24 animate-pulse" />}
            {logs.data?.length === 0 && (
              <p className="text-[13px] text-ink-soft">Aún no hay registros de salud.</p>
            )}
            {logs.data?.map((log) => (
              <div
                key={log.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-xl bg-cream p-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-extrabold leading-tight">
                    {formatDay(log.timestamp)} · {formatTime(log.timestamp)}
                  </p>
                  {log.fever !== null && (
                    <p className="mt-0.5 text-[13px] font-bold text-coral">Fiebre: {log.fever} ºC</p>
                  )}
                  {log.medication && (
                    <p className="mt-0.5 break-words text-[13px] text-ink-soft">
                      Medicación: {log.medication}
                    </p>
                  )}
                  {log.notes && (
                    <p className="mt-0.5 break-words text-[13px] text-ink-soft">{log.notes}</p>
                  )}
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => remove.mutate(log.id)}
                    aria-label="Eliminar registro de salud"
                    className="grid size-8 shrink-0 place-items-center rounded-md bg-canvas text-ink-soft"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
