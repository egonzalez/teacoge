import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import { SpanishDateInput } from "@/components/SpanishDateTimeInput";
import { adminDeletePatient, adminUpdatePatient } from "@/lib/admin.functions";

/**
 * Solo identidad: nombre, apellidos, fecha de nacimiento y quién la creó.
 * No muestra foto ni registros.
 */
export function AdminPatientDialog({
  patientId,
  fullName,
  birthDate,
  ownerName,
  onClose,
}: {
  patientId: string;
  fullName: string;
  birthDate: string | null;
  ownerName: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(adminUpdatePatient);
  const remove = useServerFn(adminDeletePatient);

  const parts = fullName.trim().split(/\s+/);
  const [name, setName] = useState(parts[0] ?? "");
  const [surname, setSurname] = useState(parts.slice(1).join(" "));
  const [birth, setBirth] = useState(birthDate ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await save({ data: { patientId, name, surname, birthDate: birth || null } });
      await queryClient.invalidateQueries({ queryKey: ["admin-all"] });
      toast.success("Datos guardados");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
        <div className="card-note modal-panel w-full max-w-md p-4">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 text-[18px] font-extrabold break-words">Datos de la persona</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-2xl bg-canvas p-2">
              <X className="size-5" />
            </button>
          </div>

          <div className="mt-3 grid gap-3">
            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Nombre</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Apellidos</span>
              <input
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Fecha de nacimiento
              </span>
              <SpanishDateInput
                value={birth}
                onChange={setBirth}
                className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
              />
            </label>

            <p className="rounded-2xl bg-canvas p-3 text-[13px] font-bold text-ink-soft">
              Creada por {ownerName}
            </p>

            <button
              type="button"
              disabled={busy || !name.trim()}
              onClick={() => void submit()}
              className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              Guardar cambios
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!window.confirm("¿Eliminar esta persona y todos sus registros? No se puede deshacer.")) return;
                setBusy(true);
                void remove({ data: { patientId } })
                  .then(async () => {
                    await queryClient.invalidateQueries({ queryKey: ["admin-all"] });
                    toast.success("Persona eliminada");
                    onClose();
                  })
                  .catch((err) =>
                    toast.error(err instanceof Error ? err.message : "No se pudo eliminar"),
                  )
                  .finally(() => setBusy(false));
              }}
              className="flex items-center justify-center gap-2 rounded-2xl bg-berry/10 py-3 text-[15px] font-bold text-berry disabled:opacity-60"
            >
              <Trash2 className="size-4" />
              Eliminar persona
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
