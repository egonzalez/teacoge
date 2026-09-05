import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, Mail, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";

import { createInvite, listInvites, revokeInvite } from "@/lib/invites.functions";

type Level = "none" | "read" | "write";

export function ShareAccess({
  patients,
  onClose,
}: {
  patients: { id: string; first_name: string }[];
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [busy, setBusy] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);


  const queryClient = useQueryClient();
  const fetchInvites = useServerFn(listInvites);
  const create = useServerFn(createInvite);
  const revoke = useServerFn(revokeInvite);

  const invites = useQuery({
    queryKey: ["invites"],
    
    queryFn: () => fetchInvites(),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["invites"] });

  const targets = patients
    .filter((p) => (levels[p.id] ?? "none") !== "none")
    .map((p) => ({ patientId: p.id, canWrite: levels[p.id] === "write" }));

  const submit = async () => {
    if (targets.length === 0) {
      toast.error("Elige al menos una persona y su nivel de acceso");
      return;
    }
    setBusy(true);
    try {
      const res = await create({ data: { targets, email, role: "FAMILY" as const } });
      setEmail("");
      setLevels({});
      refresh();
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
    <ModalPortal>
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartir acceso"
      className="fixed inset-0 z-[100] grid place-items-end overflow-y-auto bg-ink/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
    >
      <div ref={panelRef} tabIndex={-1} className="card-note w-full max-w-lg p-5 outline-none">

        <div className="flex items-center gap-2">
          <UserPlus className="size-5 shrink-0 text-coral" />
          <p className="min-w-0 flex-1 font-display text-xl">Compartir acceso</p>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-10 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Correo de la persona (opcional)
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="terapeuta@centro.es"
              className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
            />
          </label>

          <div className="grid gap-2">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Personas y nivel de acceso
            </span>
            {patients.map((p) => {
              const level = levels[p.id] ?? "none";
              return (
                <div
                  key={p.id}
                  className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5"
                >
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
            className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[15px] font-bold text-ink disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            Crear código de invitación
          </button>

          <div className="grid gap-2">
            {invites.isLoading && <div className="h-12 animate-pulse rounded-xl bg-ink/5" />}
            {invites.data?.length === 0 && (
              <p className="text-[13px] text-ink-soft">Todavía no has creado invitaciones.</p>
            )}
            {invites.data?.map((inv) => {
              const detail = inv.people
                .map((p) => `${p.name}: ${p.canWrite ? "puede editar" : "solo visualizar"}`)
                .join("\n");
              return (
                <div
                  key={inv.code}
                  className="flex items-center gap-2 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[15px] font-semibold tracking-wide">
                      {inv.code}
                    </p>
                    <p className="text-[12px] text-ink-soft">
                      {inv.email ?? "sin correo"}
                      {inv.accepted_at ? " · ya usada" : ""}
                    </p>
                    <ul className="mt-1 grid gap-0.5">
                      {inv.people.map((p) => (
                        <li key={p.patientId} className="text-[12px] text-ink-soft">
                          {p.name} · {p.canWrite ? "puede editar" : "solo visualizar"}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {inv.email && (
                    <a
                      href={`mailto:${inv.email}?subject=${encodeURIComponent("Acceso a TEA ABALog")}&body=${encodeURIComponent(`Te comparto el acceso para registrar en TEA ABALog.\n\nAbre este enlace y entra solo con tu correo (sin crear ninguna cuenta):\n${typeof window === "undefined" ? "" : window.location.origin}/invitacion?code=${inv.code}\n\nCódigo de invitación: ${inv.code}\nAcceso concedido:\n${detail}`)}`}
                      aria-label="Enviar por correo"
                      className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-coral/50 bg-coral/15 text-coral"
                    >
                      <Mail className="size-4" />
                    </a>
                  )}
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(inv.code);
                      toast.success("Código copiado");
                    }}
                    aria-label="Copiar código"
                    className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
                  >
                    <Copy className="size-4" />
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await revoke({ data: { code: inv.code } });
                        refresh();
                        toast.success("Invitación anulada");
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "No se pudo anular");
                      }
                    }}
                    aria-label="Anular invitación"
                    className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-berry/40 bg-berry/10 text-berry"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
