import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { createInvite } from "@/lib/invites.functions";

type Level = "none" | "read" | "write";

export const INVITE_ROLES = [
  { v: "FAMILY", label: "Madre, Padre/Tutor/a legal" },
  { v: "THERAPIST", label: "Terapeuta" },
  { v: "EDUCATOR", label: "Docente" },
] as const;

export function InviteForm({
  patients,
  onCreated,
}: {
  patients: { id: string; first_name: string }[];
  onCreated?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<(typeof INVITE_ROLES)[number]["v"]>("THERAPIST");
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [busy, setBusy] = useState(false);
  const create = useServerFn(createInvite);

  const targets = patients
    .filter((p) => (levels[p.id] ?? "none") !== "none")
    .map((p) => ({ patientId: p.id, canWrite: levels[p.id] === "write" }));

  const submit = async () => {
    if (!email.trim()) {
      toast.error("Escribe el correo de la persona invitada");
      return;
    }
    if (targets.length === 0) {
      toast.error("Elige al menos una persona y su nivel de acceso");
      return;
    }
    setBusy(true);
    try {
      const res = await create({ data: { targets, email: email.trim(), role } });
      setEmail("");
      setLevels({});
      onCreated?.();
      toast.success(`Invitación creada: ${res.code}`, {
        description: `Da acceso a ${targets.length} persona${targets.length > 1 ? "s" : ""}.`,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo crear la invitación");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3">
      <label className="grid gap-1.5">
        <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
          Correo de la persona
        </span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="terapeuta@centro.es"
          className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
        />
      </label>

      <div className="grid gap-1.5">
        <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Rol</span>
        <div className="grid gap-1.5 sm:grid-cols-3">
          {INVITE_ROLES.map((r) => (
            <button
              key={r.v}
              type="button"
              onClick={() => setRole(r.v)}
              className={
                role === r.v
                  ? "rounded-lg border-2 border-coral bg-coral/15 px-2 py-2.5 text-[12px] font-bold"
                  : "rounded-lg border-2 border-ink/10 bg-cream px-2 py-2.5 text-[12px] font-semibold text-ink-soft"
              }
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-2">
        <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
          Personas y nivel de acceso
        </span>
        {patients.length === 0 && (
          <p className="text-[13px] text-ink-soft">
            Primero añade una persona para poder compartir su acceso.
          </p>
        )}
        {patients.map((p) => {
          const level = levels[p.id] ?? "none";
          return (
            <div key={p.id} className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5">
              <p className="text-[14px] font-bold">{p.first_name}</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { v: "none", label: "Sin acceso" },
                    { v: "read", label: "Solo ver" },
                    { v: "write", label: "Puede editar" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setLevels((prev) => ({ ...prev, [p.id]: opt.v }))}
                    className={
                      level === opt.v
                        ? "rounded-lg border-2 border-coral bg-coral/15 px-2 py-2 text-[12px] font-bold"
                        : "rounded-lg border-2 border-ink/10 bg-cream px-2 py-2 text-[12px] font-semibold text-ink-soft"
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={submit}
        disabled={busy}
        className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
      >
        {busy && <Loader2 className="size-4 animate-spin" />}
        Crear código de invitación
      </button>
    </div>
  );
}
