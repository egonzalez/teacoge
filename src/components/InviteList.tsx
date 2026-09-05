import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Link2, Mail, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { INVITE_ROLES } from "@/components/InviteForm";
import { listInvites, revokeInvite, type InviteGroup } from "@/lib/invites.functions";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function status(inv: InviteGroup) {
  if (inv.accepted_at) return { label: "Aceptada", tone: "mint" as const };
  if (new Date(inv.expires_at).getTime() < Date.now())
    return { label: "Caducada", tone: "berry" as const };
  return { label: "Pendiente", tone: "sky" as const };
}

const toneClass = {
  mint: "border-mint/40 bg-mint/10 text-mint",
  berry: "border-berry/40 bg-berry/10 text-berry",
  sky: "border-sky/40 bg-sky/10 text-sky",
};

export function useInvites() {
  const fetchInvites = useServerFn(listInvites);
  return useQuery({ queryKey: ["invites"], queryFn: () => fetchInvites() });
}

export function InviteList() {
  const queryClient = useQueryClient();
  const invites = useInvites();
  const revoke = useServerFn(revokeInvite);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["invites"] });

  const linkFor = (code: string) =>
    `${typeof window === "undefined" ? "" : window.location.origin}/invitacion?code=${code}`;

  return (
    <div className="grid gap-2">
      {invites.isLoading && <div className="h-16 animate-pulse rounded-xl bg-ink/5" />}
      {invites.data?.length === 0 && (
        <p className="text-[13px] text-ink-soft">Todavía no has enviado invitaciones.</p>
      )}
      {invites.data?.map((inv) => {
        const st = status(inv);
        const roleLabel = INVITE_ROLES.find((r) => r.v === inv.role)?.label ?? inv.role;
        const detail = inv.people
          .map((p) => `${p.name}: ${p.canWrite ? "puede editar" : "solo visualizar"}`)
          .join("\n");
        return (
          <div key={inv.code} className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-[17px] font-semibold tracking-wide">{inv.code}</p>
              <span
                className={`rounded-lg border-2 px-2 py-0.5 text-[11px] font-bold ${toneClass[st.tone]}`}
              >
                {st.label}
              </span>
              <span className="rounded-lg border-2 border-ink/10 bg-cream px-2 py-0.5 text-[11px] font-bold text-ink-soft">
                {roleLabel}
              </span>
            </div>

            <p className="mt-1 text-[13px] font-semibold break-all">{inv.email ?? "sin correo"}</p>

            <ul className="mt-1.5 grid gap-0.5">
              {inv.people.map((p) => (
                <li key={p.patientId} className="text-[12px] text-ink-soft">
                  {p.name} · {p.canWrite ? "puede editar" : "solo visualizar"}
                </li>
              ))}
            </ul>

            <p className="mt-1.5 text-[12px] text-ink-soft">
              {inv.accepted_at
                ? `Aceptada por ${inv.accepted_name ?? inv.email ?? "la persona invitada"} el ${fmt(inv.accepted_at)}`
                : `Caduca el ${fmt(inv.expires_at)}`}
            </p>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {inv.email && (
                <a
                  href={`mailto:${inv.email}?subject=${encodeURIComponent("Acceso a ContiGO")}&body=${encodeURIComponent(`Te comparto el acceso para registrar en ContiGO.\n\nAbre este enlace:\n${linkFor(inv.code)}\n\nCódigo de invitación: ${inv.code}\nAcceso concedido:\n${detail}`)}`}
                  aria-label="Enviar por correo"
                  className="flex items-center gap-1.5 rounded-xl border-2 border-coral/50 bg-coral/15 px-3 py-2 text-[12px] font-bold text-coral"
                >
                  <Mail className="size-4" />
                  Enviar
                </a>
              )}
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(linkFor(inv.code));
                  toast.success("Enlace copiado");
                }}
                className="flex items-center gap-1.5 rounded-xl border-2 border-ink/10 bg-cream px-3 py-2 text-[12px] font-bold"
              >
                <Link2 className="size-4" />
                Enlace
              </button>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(inv.code);
                  toast.success("Código copiado");
                }}
                className="flex items-center gap-1.5 rounded-xl border-2 border-ink/10 bg-cream px-3 py-2 text-[12px] font-bold"
              >
                <Copy className="size-4" />
                Código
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
                className="flex items-center gap-1.5 rounded-xl border-2 border-berry/40 bg-berry/10 px-3 py-2 text-[12px] font-bold text-berry"
              >
                <Trash2 className="size-4" />
                Anular
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
