import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import { SpanishDateTimeInput } from "@/components/SpanishDateTimeInput";

import { PERIOD_PHASE, allowedPeriodPhases, BEHAVIOR_CHOICES, BEHAVIOR_GROUPS, KIND_LABEL, KIND_TABLE, type LogKind, type TimelineEntry } from "@/lib/logs";
import { useMedicationPlan } from "@/hooks/useMedicationPlan";
import { usePatientLogs } from "@/hooks/usePatientData";
import { deleteLog, fromInputValue, insertLog, toInputValue, updateLog } from "@/lib/logCrud";
import { currentPosition, type Coords } from "@/lib/geo";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin, useIsGuardian } from "@/hooks/useRole";

type Field = {
  name: string;
  label: string;
  type: "datetime" | "text" | "textarea" | "number" | "select";
  options?: { value: string; label: string; group?: string }[];
  min?: number;
  max?: number;
  required?: boolean;
};

const FIELDS: Record<LogKind, Field[]> = {
  PICTOGRAM: [],
  HEALTH: [
    { name: "timestamp", label: "Fecha y hora", type: "datetime", required: true },
    { name: "fever", label: "Fiebre (ºC)", type: "number", min: 30, max: 45 },
    { name: "medication", label: "Medicación administrada", type: "text" },
    { name: "notes", label: "Notas", type: "textarea" },
  ],
  ILLNESS: [
    { name: "illness", label: "Enfermedad (resfriado, gastroenteritis…)", type: "text", required: true },
    { name: "illness_start", label: "Fecha y hora", type: "datetime", required: true },
    { name: "phase", label: "Día de la enfermedad", type: "select", required: true, options: Object.entries(PERIOD_PHASE).map(([value, label]) => ({ value, label })) },
    { name: "illness_end", label: "Día final (si ya ha terminado)", type: "datetime" },
    { name: "fever", label: "Fiebre (ºC)", type: "number", min: 30, max: 45 },
    { name: "symptoms", label: "Síntomas", type: "textarea" },
    { name: "medication", label: "Medicamentos tomados", type: "textarea" },
    { name: "notes", label: "Notas", type: "textarea" },
  ],
  ABC: [
    { name: "timestamp", label: "Fecha y hora", type: "datetime", required: true },
    {
      name: "environment",
      label: "Entorno",
      type: "select",
      options: [
        { value: "HOME", label: "Hogar" },
        { value: "SCHOOL", label: "Escuela" },
        { value: "STREET", label: "Calle" },
        { value: "PARK", label: "Parque" },
        { value: "OTHER", label: "Otro" },
      ],
    },
    { name: "antecedent", label: "Antecedentes", type: "textarea" },
    { name: "triggers", label: "Desencadenantes", type: "textarea" },
    {
      name: "behavior_pick",
      label: "Conducta",
      type: "select",
      options: [
        { value: "", label: "Elegir de la lista…" },
        ...BEHAVIOR_GROUPS.flatMap((g) => g.items.map((b) => ({ value: b, label: b, group: g.label }))),
      ],
    },
    { name: "behavior", label: "Conducta observada (detalle)", type: "textarea" },
    { name: "regulation", label: "Regulación", type: "textarea" },
    { name: "intensity", label: "Intensidad (1-5)", type: "number", min: 1, max: 5 },
  ],
  SLEEP: [
    { name: "sleep_start", label: "Se acostó", type: "datetime", required: true },
    { name: "sleep_end", label: "Se despertó", type: "datetime" },
    { name: "awakenings", label: "Despertares", type: "number", min: 0, max: 30 },
    { name: "quality", label: "Calidad (1-5)", type: "number", min: 1, max: 5 },
    { name: "notes", label: "Notas", type: "textarea" },
  ],
  MEAL: [
    { name: "timestamp", label: "Fecha y hora", type: "datetime", required: true },
    { name: "meal_type", label: "Toma (desayuno, comida…)", type: "text" },
    { name: "food_description", label: "Qué comió", type: "textarea" },
    { name: "amount_eaten_percentage", label: "% que comió", type: "number", min: 0, max: 100 },
    { name: "sensory_rejection", label: "Rechazo sensorial", type: "text" },
  ],
  SPHINCTER: [
    { name: "timestamp", label: "Fecha y hora", type: "datetime", required: true },
    {
      name: "type",
      label: "Tipo",
      type: "select",
      options: [
        { value: "URINE", label: "Pipí" },
        { value: "FECES", label: "Caca" },
      ],
    },
    {
      name: "location",
      label: "Lugar",
      type: "select",
      options: [
        { value: "TOILET", label: "Váter" },
        { value: "POTTY", label: "Orinal" },
        { value: "DIAPER", label: "Pañal" },
        { value: "ACCIDENT", label: "Escape" },
      ],
    },
    {
      name: "initiative",
      label: "Iniciativa",
      type: "select",
      options: [
        { value: "INDEPENDENT", label: "Autónomo" },
        { value: "PROMPTED", label: "Con ayuda" },
        { value: "ACCIDENT", label: "Accidente" },
      ],
    },
    {
      name: "bristol_scale",
      label: "Escala de heces (Bristol)",
      type: "select",
      options: [
        { value: "", label: "Sin indicar" },
        { value: "1", label: "1 · Bolitas duras y separadas" },
        { value: "2", label: "2 · Forma alargada y grumosa" },
        { value: "3", label: "3 · Alargada con grietas" },
        { value: "4", label: "4 · Lisa y blanda (normal)" },
        { value: "5", label: "5 · Trozos blandos con bordes claros" },
        { value: "6", label: "6 · Trozos pastosos, deshechos" },
        { value: "7", label: "7 · Líquida, sin trozos sólidos" },
      ],
    },

    { name: "notes", label: "Notas", type: "textarea" },
  ],
  MEDICATION: [
    { name: "administered_time", label: "Hora de la toma", type: "datetime", required: true },
    { name: "medication_name", label: "Medicación", type: "text", required: true },
    { name: "dose", label: "Dosis", type: "text" },
    { name: "side_effects", label: "Efectos secundarios", type: "textarea" },
  ],
  PERIOD: [
    { name: "period_start", label: "Fecha y hora", type: "datetime", required: true },
    { name: "phase", label: "Día de la menstruación", type: "select", required: true, options: [] },
    {
      name: "flow",
      label: "Sangrado",
      type: "select",
      options: [
        { value: "", label: "Sin indicar" },
        { value: "LIGHT", label: "Leve" },
        { value: "MEDIUM", label: "Moderado" },
        { value: "HEAVY", label: "Abundante" },
      ],
    },
    { name: "pain", label: "Dolor (0-5)", type: "number", min: 0, max: 5 },
    {
      name: "mood",
      label: "Estado de ánimo",
      type: "select",
      options: [
        { value: "", label: "Sin indicar" },
        { value: "Tranquila", label: "Tranquila" },
        { value: "Contenta", label: "Contenta" },
        { value: "Triste", label: "Triste" },
        { value: "Irritable", label: "Irritable" },
        { value: "Ansiosa", label: "Ansiosa" },
        { value: "Cansada", label: "Cansada" },
      ],
    },
    { name: "pain_medication", label: "Medicamento para el dolor", type: "text" },
    { name: "notes", label: "Notas", type: "textarea" },
  ],
};

function initialValues(kind: LogKind, entry?: TimelineEntry) {
  const values: Record<string, string> = {};
  for (const field of FIELDS[kind]) {
    const raw = entry?.row[field.name];
    if (field.type === "datetime") {
      values[field.name] = entry
        ? toInputValue(raw)
        : field.name === "sleep_end" || field.name === "period_end" || field.name === "illness_end"
          ? ""
          : toInputValue(new Date().toISOString());
    } else if (raw === null || raw === undefined) {
      values[field.name] = field.type === "select" ? (field.options?.[0]?.value ?? "") : "";
    } else {
      values[field.name] = String(raw);
    }
  }
  if (kind === "ILLNESS") values["phase"] = String(entry?.row["phase"] ?? "START");
  if (kind === "ABC" && entry) {
    const behavior = String(entry.row["behavior"] ?? "");
    const match = BEHAVIOR_CHOICES.find((b) => behavior.startsWith(b));
    if (match) {
      values["behavior_pick"] = match;
      values["behavior"] = behavior.slice(match.length).replace(/^\s*·\s*/, "");
    }
  }
  return values;
}

export function LogEditor({
  patientId,
  kind,
  entry,
  onClose,
}: {
  patientId: string;
  kind: LogKind;
  entry?: TimelineEntry | undefined;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(kind, entry));
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin(user?.id);
  const { isGuardian } = useIsGuardian(user?.id);
  const canChangeExisting = isAdmin || isGuardian;
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const plan = useMedicationPlan(kind === "MEDICATION" ? patientId : undefined);
  const planRows = plan.data ?? [];
  const coordsRef = useRef<Coords | null>(null);

  const hasCoords =
    typeof entry?.row["latitude"] === "number" && typeof entry?.row["longitude"] === "number";

  // Pide la ubicación nada más abrir el formulario (así el permiso se solicita pronto).
  useEffect(() => {
    if (hasCoords) return;
    let cancelled = false;
    void currentPosition().then((c) => {
      if (!cancelled) coordsRef.current = c;
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logs = usePatientLogs(kind === "PERIOD" ? patientId : undefined);
  const periodStartIso = (() => {
    try { return fromInputValue(values["period_start"] ?? ""); } catch { return null; }
  })();
  const previousPhase =
    kind === "PERIOD"
      ? ((logs.data?.entries ?? [])
          .filter(
            (e) =>
              e.kind === "PERIOD" &&
              e.rowId !== entry?.rowId &&
              (!periodStartIso || new Date(e.at).getTime() < new Date(periodStartIso).getTime()),
          )
          .sort((a, b) => (a.at < b.at ? 1 : -1))[0]?.row["phase"] as string | undefined)
      : undefined;
  const allowedPhases = allowedPeriodPhases(previousPhase);
  useEffect(() => {
    if (kind !== "PERIOD") return;
    if (!allowedPhases.includes(values["phase"] ?? "")) setValues((v) => ({ ...v, phase: allowedPhases[0]! }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, allowedPhases.join(","), values["phase"]]);

  const fields: Field[] = FIELDS[kind].filter((field) => kind !== "ILLNESS" || field.name !== "illness_end" || (entry != null && entry.row["phase"] == null)).map((field) => {
    if (kind === "PERIOD" && field.name === "phase")
      return { ...field, options: allowedPhases.map((p) => ({ value: p, label: PERIOD_PHASE[p]! })) };
    if (kind !== "MEDICATION" || planRows.length === 0) return field;
    if (field.name === "medication_name") {
      const names = [...new Set(planRows.map((r) => r.medication_name))];
      return {
        ...field,
        type: "select",
        options: [{ value: "", label: "Elige de la pauta" }, ...names.map((n) => ({ value: n, label: n }))],
      };
    }
    if (field.name === "dose") {
      const doses = [
        ...new Set(
          planRows
            .filter(
              (r) =>
                !values["medication_name"] || r.medication_name === values["medication_name"],
            )
            .map((r) => r.dose)
            .filter((d): d is string => Boolean(d)),
        ),
      ];
      if (doses.length === 0) return field;
      return {
        ...field,
        type: "select",
        options: [{ value: "", label: "Sin indicar" }, ...doses.map((d) => ({ value: d, label: d }))],
      };
    }
    return field;
  });

  const table = KIND_TABLE[kind];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["logs", patientId] });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const field of fields) {
        if (field.name === "behavior_pick") continue;
        const value = values[field.name] ?? "";
        if (field.type === "datetime") payload[field.name] = fromInputValue(value);
        else if (field.type === "number") payload[field.name] = value === "" ? null : Number(value);
        else if (field.name === "bristol_scale") payload[field.name] = value === "" ? null : Number(value);
        else if (field.type === "select") payload[field.name] = value || null;
        else payload[field.name] = value.trim() || null;
      }
      if (kind === "ILLNESS" && !(entry && entry.row["phase"] == null)) payload["illness_end"] = null;
      if (kind === "SLEEP" && payload["awakenings"] === null) payload["awakenings"] = 0;
      if (kind === "ABC") {
        const pick = (values["behavior_pick"] ?? "").trim();
        const detail = (values["behavior"] ?? "").trim();
        const behavior = [pick, detail].filter(Boolean).join(" · ");
        if (!behavior) throw new Error("Elige una conducta de la lista o escríbela.");
        payload["behavior"] = behavior;
      }

      if (!hasCoords) {
        const coords = coordsRef.current ?? (await currentPosition());
        if (coords) {
          payload["latitude"] = coords.latitude;
          payload["longitude"] = coords.longitude;
        } else {
          toast.info("Guardado sin ubicación: revisa el permiso de ubicación del navegador.");
        }
      }

      if (entry && !canChangeExisting) throw new Error("Tu perfil solo puede añadir registros nuevos.");
      if (entry) await updateLog(table, entry.rowId, payload);
      else await insertLog(table, { ...payload, patient_id: patientId });

      refresh();
      toast.success(entry ? "Registro actualizado" : "Registro añadido");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!entry) return;
    if (!canChangeExisting) return;
    setBusy(true);
    try {
      await deleteLog(table, entry.rowId);
      refresh();
      toast.success("Registro eliminado");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo eliminar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
      <form onSubmit={submit} className="card-note modal-panel w-full max-w-md p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl">
            {entry ? "Editar" : "Nuevo"} · {KIND_LABEL[kind]}
          </h2>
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
          {fields.map((field) => (
            <label key={field.name} className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                {field.label}
              </span>
              {field.type === "datetime" ? (
                <SpanishDateTimeInput
                  required={Boolean(field.required)}
                  value={values[field.name] ?? ""}
                  onChange={(value) => setValues((v) => ({ ...v, [field.name]: value }))}
                  className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              ) : field.type === "textarea" ? (
                <textarea
                  rows={2}
                  required={field.required}
                  value={values[field.name] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                  className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              ) : field.type === "select" ? (
                <select
                  value={values[field.name] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                  className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                >
                  {(() => {
                    const opts = field.options ?? [];
                    const groups = [...new Set(opts.map((o) => o.group).filter((g): g is string => !!g))];
                    return <>
                      {opts.filter((o) => !o.group).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      {groups.map((g) => <optgroup key={g} label={g}>
                        {opts.filter((o) => o.group === g).map((o) => <option key={`${g}-${o.value}`} value={o.value}>{o.label}</option>)}
                      </optgroup>)}
                    </>;
                  })()}
                </select>
              ) : (
                <input
                  type={field.type === "number" ? "number" : "text"}
                  min={field.min}
                  max={field.max}
                  required={field.required}
                  value={values[field.name] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                  className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              )}
            </label>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {entry ? "Guardar cambios" : "Añadir registro"}
          </button>
          {entry && canChangeExisting && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              aria-label="Eliminar registro"
              className="grid w-14 place-items-center rounded-2xl border-2 border-berry bg-berry/10 text-berry disabled:opacity-60"
            >
              <Trash2 className="size-5" />
            </button>
          )}
        </div>
      </form>
    </div>
    </ModalPortal>
  );
}
