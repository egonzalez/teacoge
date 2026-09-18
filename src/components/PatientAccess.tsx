import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import {
  cancelInvite,
  listAccess,
  revokeAccess,
  setAccessLevel,
  shareAccess,
} from "@/lib/access.functions";

const PUBLIC_APP_ORIGIN = "https://appteacoge.teacoge.org";

const ROLES = [
  { v: "FAMILY", label: "Madre o Padre" },
  { v: "THERAPIST", label: "Terapeuta" },
  { v: "EDUCATOR", label: "Docente" },
  { v: "SUPPORT", label: "Apoyo" },
] as const;

const ROLE_LABEL: Record<string, string> = {
  FAMILY: "Madre o Padre",
  THERAPIST: "Terapeuta",
  EDUCATOR: "Docente",
  SUPPORT: "Apoyo",
  PATIENT_TEA: "Persona TEA",
};

const LEVEL_LABEL: Record<"ADMIN" | "WRITE" | "READ", string> = {
  ADMIN: "Administración",
  WRITE: "Edición",
  READ: "Solo ver",
};

export function PatientAccessDialog({
  patientId,
  patientName,
  onClose,
}: {
  patientId: string;
  patientName: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const load = useServerFn(listAccess);
  const share = useServerFn(shareAccess);
  const setLevel = useServerFn(setAccessLevel);
  const revoke = useServerFn(revokeAccess);
  const cancel = useServerFn(cancelInvite);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [canWrite, setCanWrite] = useState(false);
  const [role, setRole] = useState<(typeof ROLES)[number]["v"]>("THERAPIST");
  const [busy, setBusy] = useState(false);

  const access = useQuery({
    queryKey: ["access", patientId],
    queryFn: () => load({ data: { patientId } }),
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["access", patientId] }),
      queryClient.invalidateQueries({ queryKey: ["pending-invites"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-all"] }),
    ]);
  };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
      toast.success(ok);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo completar");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !name.trim() || !surname.trim()) return;
    setBusy(true);
    try {
      const res = await share({
        data: {
          patientId,
          email: email.trim(),
          name: name.trim(),
          surname: surname.trim(),
          canWrite,
          role,
          origin: window.location.origin,
        },
      });
      setEmail("");
      setName("");
      setSurname("");
      await refresh();
      if (res.granted) {
        toast.success("Acceso concedido");
      } else if (res.emailed) {
        toast.success("Invitación enviada por correo", {
          description: "Recibirá un enlace para crear su contraseña y entrar.",
        });
      } else if (res.link) {
        const url = `${PUBLIC_APP_ORIGIN}${res.link}`;
        await navigator.clipboard?.writeText(url).catch(() => undefined);
        toast.success("Enlace de acceso copiado", {
          description: "No se pudo enviar el correo: envíale el enlace copiado.",
        });
      }
    } catch (err) {
      await refresh();
      toast.error(err instanceof Error ? err.message : "No se pudo compartir el acceso");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
        <div className="card-note modal-panel w-full max-w-md p-4">
          <div className="flex items-center gap-2">
            <UserPlus className="size-5 shrink-0 text-coral" />
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl">Accesos de {patientName}</h2>
              <p className="text-[13px] text-ink-soft">Quién puede ver o editar sus registros.</p>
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

          {access.isLoading && <div className="mt-3 h-20 animate-pulse rounded-2xl bg-cream" />}
          {access.error && (
            <p className="mt-3 rounded-2xl border-2 border-berry/40 bg-berry/10 p-3 text-[13px] font-bold text-berry">
              {access.error instanceof Error ? access.error.message : "No se pudieron cargar los accesos"}
            </p>
          )}

          <div className="mt-3 grid gap-2">
            {(access.data?.entries ?? []).map((entry) => (
              <div key={entry.userId} className="rounded-2xl bg-canvas p-2.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[15px] font-bold">{entry.name}</p>
                    <p className="break-words text-[12px] text-ink-soft">
                      {entry.email ?? "sin correo"}
                      {entry.role ? ` · ${ROLE_LABEL[entry.role] ?? entry.role}` : ""}
                    </p>
                    <span className="mt-1 inline-block bg-coral/15 px-2 py-0.5 text-[11px] font-bold text-coral">
                      {LEVEL_LABEL[entry.level]}
                    </span>
                  </div>
                  {!entry.isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () => revoke({ data: { patientId, userId: entry.userId } }),
                          "Acceso retirado",
                        )
                      }
                      aria-label={`Quitar acceso de ${entry.name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-2xl border-2 border-berry bg-berry/10 text-berry disabled:opacity-60"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {[
                    { w: false, label: "Ver" },
                    { w: true, label: "Edición" },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={busy || entry.isOwner}
                      onClick={() =>
                        run(
                          () =>
                            setLevel({
                              data: { patientId, userId: entry.userId, canWrite: opt.w },
                            }),
                          "Nivel de acceso actualizado",
                        )
                      }
                      className={
                        entry.canWrite === opt.w
                          ? "rounded-xl border-2 border-coral bg-coral/15 px-2 py-2 text-[12px] font-bold"
                          : "rounded-xl bg-cream px-2 py-2 text-[12px] font-semibold text-ink-soft"
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {(access.data?.pending ?? []).map((invite) => (
              <div
                key={invite.code}
                className="flex items-start gap-2 rounded-2xl border-2 border-dashed border-ink/20 bg-cream p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-bold">
                    {invite.name ?? invite.email ?? "Invitación"}
                  </p>
                  <p className="break-words text-[12px] text-ink-soft">
                    {invite.email ?? "sin correo"}
                    {invite.role ? ` · ${ROLE_LABEL[invite.role] ?? invite.role}` : ""}
                  </p>
                  <p className="text-[12px] text-ink-soft">
                    Inactivo · pendiente de aceptar · {invite.canWrite ? "Edición" : "Ver"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(() => cancel({ data: { patientId, code: invite.code } }), "Invitación anulada")
                  }
                  aria-label="Anular invitación"
                  className="grid size-9 shrink-0 place-items-center rounded-2xl border-2 border-berry bg-berry/10 text-berry disabled:opacity-60"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={submit} className="mt-4 grid gap-3 pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-2">
              <label className="grid min-w-0 gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Nombre
                </span>
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="given-name"
                  className="w-full rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid min-w-0 gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Apellidos
                </span>
                <input
                  required
                  maxLength={150}
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  autoComplete="family-name"
                  className="w-full rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              </label>
            </div>

            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Dar acceso a un correo
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="terapeuta@centro.es"
                className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
              />
            </label>

            <div className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Perfil
              </span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
                className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
              >
                {ROLES.map((r) => (
                  <option key={r.v} value={r.v}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {[
                { w: false, label: "Ver" },
                { w: true, label: "Edición" },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setCanWrite(opt.w)}
                  className={
                    canWrite === opt.w
                      ? "rounded-xl border-2 border-coral bg-coral/15 px-2 py-2.5 text-[12px] font-bold"
                      : "rounded-xl bg-cream px-2 py-2.5 text-[12px] font-semibold text-ink-soft"
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={busy || !email.trim() || !name.trim() || !surname.trim()}
              className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              Dar acceso
            </button>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
