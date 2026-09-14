import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import {
  adminDeleteUser,
  adminSetUserAccess,
  adminUpdateUser,
  getAdminUserDetail,
} from "@/lib/admin.functions";

const ROLES = [
  { v: "FAMILY", label: "Madre o Padre" },
  { v: "THERAPIST", label: "Terapeuta" },
  { v: "EDUCATOR", label: "Docente" },
  { v: "SUPPORT", label: "Apoyo" },
] as const;

const ADMIN_ROLE = { v: "ADMIN", label: "Administrador (sin perfil de familia, terapeuta o docente)" } as const;

const LEVELS = [
  { v: "none", label: "Sin acceso" },
  { v: "read", label: "Ver" },
  { v: "write", label: "Edición" },
] as const;

export function AdminUserDialog({ userId, onClose }: { userId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const load = useServerFn(getAdminUserDetail);
  const save = useServerFn(adminUpdateUser);
  const setAccess = useServerFn(adminSetUserAccess);
  const remove = useServerFn(adminDeleteUser);

  const detail = useQuery({
    queryKey: ["admin-user", userId],
    queryFn: () => load({ data: { userId } }),
  });

  const [fullName, setFullName] = useState("");
  const [surname, setSurname] = useState("");
  const [role, setRole] = useState<string>("FAMILY");
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!detail.data) return;
    setFullName(detail.data.fullName);
    setSurname(detail.data.surname);
    setRole(detail.data.role);
    setIsAdmin(detail.data.isAdmin);
  }, [detail.data]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-user", userId] });
    await queryClient.invalidateQueries({ queryKey: ["admin-all"] });
  };

  const run = async (fn: () => Promise<unknown>, ok: string, close = false) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
      toast.success(ok);
      if (close) onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo completar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
        <div className="card-note modal-panel w-full max-w-md p-4">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl">Editar usuario</h2>
              <p className="break-words text-[13px] text-ink-soft">
                {detail.data?.email ?? "sin correo"}
              </p>
              {detail.data && (
                <p className={`mt-1 text-[12px] font-bold ${detail.data.isActive ? "text-mint" : "text-berry"}`}>
                  {detail.data.isActive ? "Activo" : "Inactivo · pendiente de activación"}
                </p>
              )}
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

          {detail.isLoading && <div className="mt-3 h-24 animate-pulse rounded-2xl bg-cream" />}
          {detail.error && (
            <p className="mt-3 rounded-2xl bg-berry/10 p-3 text-[13px] font-bold text-berry">
              {detail.error instanceof Error ? detail.error.message : "No se pudo cargar"}
            </p>
          )}

          {detail.data && (
            <>
              {detail.data.canManageUser ? (
                <div className="mt-3 grid gap-3">
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Nombre
                    </span>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Apellidos
                    </span>
                    <input
                      value={surname}
                      onChange={(e) => setSurname(e.target.value)}
                      className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                      Perfil
                    </span>
                    <select
                      value={role}
                      onChange={(e) => {
                        setRole(e.target.value);
                        if (e.target.value === "ADMIN") setIsAdmin(true);
                      }}
                      className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                    >
                      {[...ROLES, ADMIN_ROLE].map((r) => (
                        <option key={r.v} value={r.v}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-3 rounded-md bg-canvas p-3 text-[14px] font-bold">
                    <input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} className="size-5" />
                    Administrador
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(() => save({ data: { userId, fullName, surname, role, isAdmin } }), "Usuario guardado")
                    }
                    className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
                  >
                    {busy && <Loader2 className="size-4 animate-spin" />}
                    Guardar cambios
                  </button>
                </div>
              ) : (
                <div className="mt-3 rounded-2xl bg-canvas p-3">
                  <p className="text-[15px] font-bold">
                    {[fullName, surname].filter(Boolean).join(" ") || "Sin nombre"}
                  </p>
                  <p className="mt-1 text-[13px] text-ink-soft">
                    Solo puedes gestionar los permisos de las personas que has creado.
                  </p>
                </div>
              )}


              <h3 className="mt-5 text-[15px] font-extrabold">Personas y permisos</h3>
              <div className="mt-2 grid gap-2">
                {detail.data.patients.map((p) => (
                  <div key={p.patientId} className="rounded-2xl bg-canvas p-2.5">
                    <p className="text-[15px] font-bold">
                      {p.patientName}
                      {p.isOwner ? " · creó esta persona" : ""}
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {LEVELS.map((opt) => {
                        const active = p.hasAccess ? (p.canWrite ? "write" : "read") : "none";
                        return (
                          <button
                            key={opt.v}
                            type="button"
                            disabled={busy || p.isOwner}
                            onClick={() =>
                              run(
                                () => setAccess({ data: { userId, patientId: p.patientId, level: opt.v } }),
                                "Permisos actualizados",
                              )
                            }
                            className={
                              active === opt.v
                                ? "rounded-xl border-2 border-coral bg-coral/15 px-2 py-2 text-[12px] font-bold"
                                : "rounded-xl bg-cream px-2 py-2 text-[12px] font-semibold text-ink-soft disabled:opacity-60"
                            }
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-[12px] text-ink-soft">
                      {p.others.length
                        ? `Con permisos: ${p.others
                            .map(
                              (o) =>
                                `${o.name} (${o.isOwner ? "creador · " : ""}${o.canWrite ? "edición" : "ver"})`,
                            )
                            .join(" · ")}`
                        : "Nadie más tiene permisos"}
                    </p>
                  </div>
                ))}
              </div>

              {detail.data.canManageUser && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm("¿Eliminar esta cuenta? No se puede deshacer.")) return;
                    void run(() => remove({ data: { userId } }), "Cuenta eliminada", true);
                  }}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-berry/10 py-3 text-[15px] font-bold text-berry disabled:opacity-60"
                >
                  <Trash2 className="size-4" />
                  Eliminar cuenta
                </button>
              )}

            </>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
