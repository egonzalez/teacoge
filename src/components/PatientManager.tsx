import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";

import { supabase } from "@/integrations/supabase/client";
import type { Patient } from "@/hooks/usePatientData";

export function PatientManager({
  patients,
  selectedId,
  onSelect,
}: {
  patients: Patient[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [editing, setEditing] = useState<Patient | null | "new">(null);

  return (
    <section className="card-note mb-4 p-3">
      <p className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
        Personas a registrar
      </p>
      <div className="mt-2 flex items-center gap-2">
        <select
          value={selectedId}
          onChange={(e) => onSelect(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
        >
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.first_name}
            </option>
          ))}
        </select>
        <button
          onClick={() => setEditing(patients.find((p) => p.id === selectedId) ?? null)}
          aria-label="Editar persona"
          className="grid size-10 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-canvas"
        >
          <Pencil className="size-4" />
        </button>
        <button
          onClick={() => setEditing("new")}
          aria-label="Añadir persona"
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-coral text-ink"
        >
          <Plus className="size-5" />
        </button>
      </div>

      {editing && (
        <PatientForm
          patient={editing === "new" ? null : editing}
          canDelete={patients.length > 1}
          onClose={() => setEditing(null)}
          onSelect={onSelect}
        />
      )}
    </section>
  );
}

function PatientForm({
  patient,
  canDelete,
  onClose,
  onSelect,
}: {
  patient: Patient | null;
  canDelete: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const [name, setName] = useState(patient?.first_name ?? "");
  const [birth, setBirth] = useState(patient?.birth_date ?? "");
  const [notes, setNotes] = useState(patient?.sensory_notes ?? "");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const queryClient = useQueryClient();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["patients"] });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const values = {
      first_name: name.trim(),
      birth_date: birth || null,
      sensory_notes: notes.trim() || null,
    };
    const { data: auth } = await supabase.auth.getUser();
    const createdBy = auth.user?.id;
    if (!patient && !createdBy) {
      setBusy(false);
      toast.error("Vuelve a iniciar sesión para añadir personas");
      return;
    }
    const res = patient
      ? await supabase.from("patients").update(values).eq("id", patient.id)
      : await supabase.from("patients").insert({ ...values, created_by: createdBy! });
    if (res.error) {
      setBusy(false);
      toast.error(res.error.message);
      return;
    }
    if (!patient) {
      const { data: created } = await supabase
        .from("patients")
        .select("id")
        .eq("first_name", values.first_name)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (created?.id) onSelect(created.id);
    }
    setBusy(false);
    await refresh();
    toast.success(patient ? "Persona actualizada" : "Persona añadida");
    onClose();
  };

  const remove = async () => {
    if (!patient) return;
    setBusy(true);
    const { error } = await supabase.from("patients").delete().eq("id", patient.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
    toast.success("Persona eliminada");
    onClose();
  };

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
      <form onSubmit={save} className="card-note w-full max-w-md p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl">{patient ? "Editar persona" : "Nueva persona"}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-canvas"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-3 grid gap-3">
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Nombre
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Mateo"
              className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Fecha de nacimiento (opcional)
            </span>
            <input
              type="date"
              value={birth}
              onChange={(e) => setBirth(e.target.value)}
              className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Notas sensoriales y apoyos
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Le molesta el ruido fuerte, se calma con presión profunda…"
              className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
            />
          </label>
        </div>

        {confirm && (
          <p className="mt-3 rounded-xl border-2 border-berry/40 bg-berry/10 p-3 text-[13px] font-bold text-berry">
            Se borrarán también todos sus registros. Pulsa otra vez la papelera para confirmar.
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-ink disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {patient ? "Guardar cambios" : "Añadir persona"}
          </button>
          {patient && canDelete && (
            <button
              type="button"
              onClick={() => (confirm ? remove() : setConfirm(true))}
              disabled={busy}
              aria-label="Eliminar persona"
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
