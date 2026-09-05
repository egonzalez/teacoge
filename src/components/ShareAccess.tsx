import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, Mail, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { createInvite, listInvites, revokeInvite } from "@/lib/invites.functions";

export function ShareAccess({ patientId }: { patientId: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [canWrite, setCanWrite] = useState(true);
  const [busy, setBusy] = useState(false);

  const queryClient = useQueryClient();
  const fetchInvites = useServerFn(listInvites);
  const create = useServerFn(createInvite);
  const revoke = useServerFn(revokeInvite);

  const invites = useQuery({
    queryKey: ["invites", patientId],
    enabled: open,
    queryFn: () => fetchInvites({ data: { patientId } }),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["invites", patientId] });

  const submit = async () => {
    setBusy(true);
    try {
      const res = await create({
        data: { patientId, email, role: "FAMILY" as const, canWrite, canViewAnalytics: false },
      });
      setEmail("");
      refresh();
      toast.success(`Invitación creada: ${res.code}`, {
        description: "Comparte este código para que se registren con acceso.",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo crear la invitación");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-note mt-4 p-4">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 text-left text-[15px] font-bold"
      >
        <UserPlus className="size-4 shrink-0 text-coral" />
        Compartir acceso por invitación
        <span className="ml-auto text-[12px] text-ink-soft">{open ? "Ocultar" : "Abrir"}</span>
      </button>

      {open && (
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


          <div className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Nivel de permisos
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { v: true, label: "Puede editar", hint: "Añade, modifica y borra registros" },
                  { v: false, label: "Solo visualizar", hint: "Únicamente puede consultar" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setCanWrite(opt.v)}
                  className={
                    canWrite === opt.v
                      ? "rounded-xl border-2 border-coral bg-coral/15 px-3 py-2.5 text-left"
                      : "rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5 text-left"
                  }
                >
                  <span className="block text-[14px] font-bold">{opt.label}</span>
                  <span className="block text-[11px] text-ink-soft">{opt.hint}</span>
                </button>
              ))}
            </div>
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
            {invites.data?.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center gap-2 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15px] font-semibold tracking-wide">{inv.code}</p>
                  <p className="truncate text-[12px] text-ink-soft">
                    {inv.email ?? "sin correo"} ·{" "}
                    {inv.accepted_at ? "ya usada" : inv.can_write ? "puede editar" : "solo lectura"}
                  </p>
                </div>
                {inv.email && (
                  <a
                    href={`mailto:${inv.email}?subject=${encodeURIComponent("Acceso a TEA ABALog")}&body=${encodeURIComponent(`Te comparto el acceso para registrar en TEA ABALog.\n\nAbre este enlace y entra solo con tu correo (sin crear ninguna cuenta):\n${typeof window === "undefined" ? "" : window.location.origin}/invitacion?code=${inv.code}\n\nCódigo de invitación: ${inv.code}\nNivel de permisos: ${inv.can_write ? "puede editar registros" : "solo visualizar"}`)}`}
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
                      await revoke({ data: { id: inv.id } });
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
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
