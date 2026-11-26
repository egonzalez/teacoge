import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Clock3, FileDown, FileSpreadsheet, Loader2, Pill, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import { SpanishDateInput, Time24Input } from "@/components/SpanishDateTimeInput";
import { useAuth } from "@/hooks/useAuth";
import { useProfileIdentity } from "@/hooks/useRole";
import { useMedicationPlan, type PlanRow } from "@/hooks/useMedicationPlan";
import { supabase } from "@/integrations/supabase/client";
import { exportMedicationPlan, type ExportFormat } from "@/lib/export";
import { existingMedicationNames } from "@/lib/medicationNames";
import { buildPlanTable } from "@/lib/medicationPlanRows";
import { isParentProfile } from "@/lib/parentAccess";

const SLOTS = ["Mañana", "Mediodía", "Tarde", "Media tarde", "Noche"];
const ROUTES = ["Oral (por boca)", "Sublingual", "Jarabe / gotas orales", "Tópica (en la piel)", "Inhalada", "Nasal", "Ocular", "Ótica", "Rectal", "Inyectable", "Parche"];

const empty = {
  medication_name: "",
  dose: "",
  schedule_time: "",
  administration_route: "",
  start_date: "",
  end_date: "",
  side_effects: "",
  notes: "",
};

type Draft = typeof empty;

const fmt = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("es-ES") : "—");

export function MedicationPlanDialog({
  patientId,
  patientName,
  canManage: canManageProp = true,
  onClose,
}: {
  patientId: string;
  patientName: string;
  canManage?: boolean;
  onClose: () => void;
}) {
  const plan = useMedicationPlan(patientId);
  const { user } = useAuth();
  const identity = useProfileIdentity(user?.id);
  // Solo Padre o Madre pueden añadir, cambiar o borrar medicación.
  const parent = isParentProfile(identity.role, identity.relation);
  const canManage = canManageProp && parent;
  const [editing, setEditing] = useState<PlanRow | "new" | null>(null);
  const rows = plan.data ?? [];
  const { medicines, entries } = buildPlanTable(rows);
  const medicineOptions = existingMedicationNames(rows.map((row) => row.medication_name));
  const now = new Date().toTimeString().slice(0, 5);
  const nextTime =
    entries.find((entry) => entry.time && entry.time >= now)?.time ??
    entries.find((entry) => entry.time)?.time ??
    null;
  const [exporting, setExporting] = useState<ExportFormat | null>(null);

  const doExport = async (format: ExportFormat) => {
    setExporting(format);
    try {
      const name = await exportMedicationPlan(format, patientName, rows);
      toast.success(`Descargado ${name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo exportar");
    }
    setExporting(null);
  };


  if (!parent) return null;

  return (
    <>
      <ModalPortal>
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/70 backdrop-blur-sm sm:items-center sm:px-3 sm:py-4"
          onClick={onClose}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-note modal-panel w-full max-w-2xl p-4"
          >
            <div className="flex items-center gap-2">
              <Pill className="size-5 shrink-0 text-coral" />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl leading-tight break-words">Medicación de {patientName}</h2>
                <p className="text-[13px] text-ink-soft">
                  Medicamentos en columnas, horas en filas y cantidad en cada toma. Pulsa una dosis para editarla.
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

            {plan.isLoading && <div className="mt-3 h-20 animate-pulse rounded-2xl bg-cream" />}

            {!plan.isLoading && rows.length === 0 && (
              <p className="mt-3 rounded-2xl bg-cream p-3 text-[14px] text-ink-soft">
                Todavía no hay medicación en la pauta. Pulsa “Añadir medicamento”.
              </p>
            )}

            {rows.length > 0 && (
              <div className="-mx-4 mt-3 overflow-x-auto px-4">
                <table className="w-full border-collapse text-center">
                  <thead>
                    <tr className="text-[11px] font-bold text-ink-soft uppercase">
                      <th className="px-1 py-2 text-left">Hora</th>
                      {medicines.map((medicine) => (
                        <th key={medicine} className="h-28 min-w-12 px-1 py-2 align-bottom sm:h-36 sm:min-w-16">
                          <span className="mx-auto block max-h-24 overflow-hidden text-[11px] [writing-mode:vertical-rl] rotate-180 text-left font-extrabold text-ink sm:max-h-32 sm:text-[13px]">
                            {medicine}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.key} className={nextTime !== null && entry.time === nextTime ? "bg-coral/10 text-[14px]" : "text-[14px]"}>
                        <th className="px-1 py-3 text-left font-extrabold">{entry.label}</th>
                        {entry.cells.map((cell, index) => {
                          const medicine = medicines[index];
                          const when = entry.time ? `a las ${entry.time}` : "sin hora";
                          if (!cell || medicine === undefined) {
                            return <td key={`empty-${index}`} className="px-1 py-3 font-bold text-ink-soft">—</td>;
                          }
                          return (
                            <td key={cell.id} className="px-1 py-3 font-bold">
                              <button
                                type="button"
                                onClick={() => setEditing(cell)}
                                title={canManage ? `Editar ${medicine} ${when}` : `Ver ${medicine} ${when}`}
                                className="min-w-12 rounded-xl px-2 py-1 underline decoration-dotted decoration-ink-soft/60 underline-offset-4 hover:bg-coral/20 focus-visible:bg-coral/20 focus-visible:outline-none"
                              >
                                {cell.dose || "Sin dosis"}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {nextTime && (
              <p className="mt-3 flex items-center gap-2 rounded-md bg-coral/10 p-3 text-[13px] font-bold">
                <Clock3 className="size-4 text-coral" />
                Próxima administración: {nextTime}
              </p>
            )}

            {rows.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => doExport("excel")}
                  disabled={exporting !== null}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-canvas py-3 text-[14px] font-bold disabled:opacity-60"
                >
                  {exporting === "excel" ? <Loader2 className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => doExport("pdf")}
                  disabled={exporting !== null}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-canvas py-3 text-[14px] font-bold disabled:opacity-60"
                >
                  {exporting === "pdf" ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
                  PDF
                </button>
              </div>
            )}

            {canManage && <button
              type="button"
              onClick={() => setEditing("new")}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink"
            >
              <Plus className="size-5" strokeWidth={3} />
              Añadir medicamento
            </button>}
          </div>
        </div>
      </ModalPortal>

      {editing && (
        <PlanForm
          patientId={patientId}
          row={editing === "new" ? null : editing}
          existing={medicineOptions}
          readOnly={!canManage}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function PlanForm({
  patientId,
  row,
  existing = [],
  readOnly = false,
  onClose,
}: {
  patientId: string;
  row: PlanRow | null;
  existing?: string[];
  readOnly?: boolean;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>({
    medication_name: row?.medication_name ?? "",
    dose: row?.dose ?? "",
    schedule_time: row?.schedule_time ?? "",
    administration_route: row?.administration_route ?? "",
    start_date: row?.start_date ?? "",
    end_date: row?.end_date ?? "",
    side_effects: row?.side_effects ?? "",
    notes: row?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["medication-plan", patientId] });

  const set = (key: keyof Draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.medication_name.trim()) return;
    const t = draft.schedule_time.trim();
    if (t && !SLOTS.includes(t) && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) {
      toast.error("Escribe la hora como hh:mm, por ejemplo 18:30");
      return;
    }
    setBusy(true);
    const values = {
      medication_name: draft.medication_name.trim(),
      dose: draft.dose.trim() || null,
      schedule_time: draft.schedule_time.trim() || null,
      administration_route: draft.administration_route.trim() || null,
      start_date: draft.start_date || null,
      end_date: draft.end_date || null,
      side_effects: draft.side_effects.trim() || null,
      notes: draft.notes.trim() || null,
    };
    const res = row
      ? await supabase.from("medication_plan").update(values).eq("id", row.id)
      : await supabase.from("medication_plan").insert({ ...values, patient_id: patientId });
    setBusy(false);
    if (res.error) {
      toast.error(res.error.message);
      return;
    }
    await refresh();
    toast.success(row ? "Medicamento actualizado" : "Medicamento añadido");
    onClose();
  };

  const remove = async () => {
    if (!row) return;
    setBusy(true);
    const { error } = await supabase.from("medication_plan").delete().eq("id", row.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
    toast.success("Medicamento retirado de la pauta");
    onClose();
  };

  const field = (
    key: keyof Draft,
    label: string,
    type: "text" | "time" | "date" | "textarea" = "text",
  ) => (
    <label className="grid gap-1.5">
      <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">{label}</span>
      {type === "date" ? (
        <SpanishDateInput
          value={draft[key]}
          onChange={(value) => set(key, value)}
          className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
        />
      ) : type === "time" ? (
        <Time24Input
          value={draft[key]}
          onChange={(value) => set(key, value)}
          className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
        />
      ) : type === "textarea" ? (
        <textarea
          disabled={readOnly}
          rows={2}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
        />
      ) : (
        <input
          disabled={readOnly}
          type={type}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
        />
      )}
    </label>
  );

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
        <form onSubmit={save} className="card-note modal-panel w-full max-w-md p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl">{readOnly ? "Detalle del medicamento" : row ? "Editar medicamento" : "Nuevo medicamento"}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-3 grid gap-3">
            <div className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Medicamento</span>
              {row === null && existing.length > 0 && (
                <>
                  <select
                    disabled={readOnly}
                    value=""
                    aria-label="Elegir un medicamento que ya esté en la pauta"
                    onChange={(e) => {
                      if (e.target.value) set("medication_name", e.target.value);
                    }}
                    className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                  >
                    <option value="">Elegir uno que ya esté en la pauta…</option>
                    {existing.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <span className="text-[12px] text-ink-soft">o escribe el nombre de uno nuevo</span>
                </>
              )}
              <input
                disabled={readOnly}
                list="medication-name-options"
                value={draft.medication_name}
                onChange={(e) => set("medication_name", e.target.value)}
                placeholder="Nombre del medicamento"
                className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
              />
              <datalist id="medication-name-options">
                {existing.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
            {field("dose", "Dosis")}
            <div className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Hora de administración</span>
              <div className="grid grid-cols-3 gap-1.5">
                {SLOTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={readOnly}
                    onClick={() => set("schedule_time", s)}
                    className={`rounded-xl px-2 py-2 text-[13px] font-bold ${draft.schedule_time === s ? "bg-coral text-coral-ink" : "bg-canvas"}`}
                  >
                    {s}
                  </button>
                ))}
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  disabled={readOnly}
                  aria-label="Otra hora (hh:mm)"
                  placeholder="Otro hh:mm"
                  value={SLOTS.includes(draft.schedule_time) ? "" : draft.schedule_time}
                  onFocus={() => { if (SLOTS.includes(draft.schedule_time)) set("schedule_time", ""); }}
                  onChange={(e) => {
                    const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                    set("schedule_time", d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d);
                  }}
                  className={`min-w-0 rounded-xl px-2 py-2 text-center text-[13px] font-bold outline-none placeholder:text-ink-soft ${!SLOTS.includes(draft.schedule_time) && draft.schedule_time ? "bg-coral text-coral-ink" : "bg-canvas"}`}
                />
              </div>
            </div>
            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Cómo se administra</span>
              <select
                disabled={readOnly}
                value={draft.administration_route}
                onChange={(e) => set("administration_route", e.target.value)}
                className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
              >
                <option value="">Sin indicar</option>
                {[...ROUTES, ...(draft.administration_route && !ROUTES.includes(draft.administration_route) ? [draft.administration_route] : [])].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
            {field("start_date", "Fecha de inicio", "date")}
            {field("end_date", "Fecha de retirada", "date")}
            {field("side_effects", "Efectos secundarios observados", "textarea")}
            {field("notes", "Notas", "textarea")}
          </div>

          {!readOnly && <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={busy || !draft.medication_name.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {row ? "Guardar cambios" : "Añadir a la pauta"}
            </button>
            {row && (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                aria-label="Eliminar de la pauta"
                className="grid w-14 place-items-center rounded-2xl border-2 border-berry bg-berry/10 text-berry disabled:opacity-60"
              >
                <Trash2 className="size-5" />
              </button>
            )}
          </div>}
          {readOnly && row && (
            <div className="mt-4 grid gap-2 rounded-md bg-canvas p-3 text-[13px]">
              <p><strong>Cómo se administra:</strong> {row.administration_route || "—"}</p>
              <p><strong>Alta:</strong> {fmt(row.start_date)}</p>
              <p><strong>Retirada:</strong> {fmt(row.end_date)}</p>
              <p><strong>Efectos secundarios:</strong> {row.side_effects || "—"}</p>
              <p><strong>Notas:</strong> {row.notes || "—"}</p>
            </div>
          )}
        </form>
      </div>
    </ModalPortal>
  );
}
