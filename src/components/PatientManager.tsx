import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";

import { supabase } from "@/integrations/supabase/client";
import type { Patient } from "@/hooks/usePatientData";

export function PatientsDialog({
  patients,
  selectedId,
  currentUserId,
  onSelect,
  onClose,
}: {
  patients: Patient[];
  selectedId: string | null;
  currentUserId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState<Patient | null | "new">(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !editing) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, onClose]);

  return (
    <>
      <ModalPortal>
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <div onClick={(e) => e.stopPropagation()} className="card-note modal-panel w-full max-w-md p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">Personas a registrar</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-canvas"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-3 grid gap-2">
              {patients.map((p) => {
                const on = p.id === selectedId;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-2 rounded-xl border-2 px-2.5 py-2 ${
                      on ? "border-coral bg-coral/10" : "border-ink/10 bg-canvas"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(p.id);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
                    >
                      {on ? (
                        <Check className="size-4 shrink-0 text-coral" strokeWidth={3} />
                      ) : (
                        <span className="size-4 shrink-0" />
                      )}
                      <span className="truncate text-[15px] font-bold">{p.first_name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      aria-label={`Editar ${p.first_name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
                    >
                      <Pencil className="size-4" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setEditing("new")}
                className="mt-1 flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink"
              >
                <Plus className="size-5" strokeWidth={3} />
                Añadir persona
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>

      {editing && (
        <PatientForm
          patient={editing === "new" ? null : editing}
          canDelete={editing !== "new" && editing.created_by === currentUserId}
          onClose={() => setEditing(null)}
          onSelect={onSelect}
        />
      )}
    </>
  );
}

export function PatientForm({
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
  const parts = (patient?.first_name ?? "").trim().split(/\s+/);
  const [name, setName] = useState(parts[0] ?? "");
  const [surname, setSurname] = useState(parts.slice(1).join(" "));
  const [birth, setBirth] = useState(patient?.birth_date ?? "");
  const [notes, setNotes] = useState(patient?.sensory_notes ?? "");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const queryClient = useQueryClient();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["patients"] });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !surname.trim()) return;
    setBusy(true);
    const values = {
      first_name: `${name.trim()} ${surname.trim()}`,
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
      if (created?.id) {
        // Vincula al creador con su rol de perfil (Madre/Padre, Terapeuta o Docente).
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", createdBy!)
          .maybeSingle();
        await supabase.from("patient_access").upsert(
          {
            patient_id: created.id,
            user_id: createdBy!,
            can_read: true,
            can_write: true,
            can_view_analytics: true,
            role: (profile?.role as "FAMILY" | "THERAPIST" | "EDUCATOR") ?? "FAMILY",
          },
          { onConflict: "patient_id,user_id" },
        );
        onSelect(created.id);
      }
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
    <div className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
      <form onSubmit={save} className="card-note modal-panel w-full max-w-md p-4">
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
              Apellido
            </span>
            <input
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              required
              placeholder="García"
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

        {patient && !canDelete && (
          <p className="mt-3 rounded-xl border-2 border-ink/10 bg-cream p-3 text-[13px] font-bold text-ink-soft">
            Solo quien creó esta persona puede eliminarla.
          </p>
        )}

        {confirm && (
          <p className="mt-3 rounded-xl border-2 border-berry/40 bg-berry/10 p-3 text-[13px] font-bold text-berry">
            Se borrarán también todos sus registros. Pulsa otra vez la papelera para confirmar.
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={busy || !name.trim() || !surname.trim()}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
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
