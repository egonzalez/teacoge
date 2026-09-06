import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useServerFn } from "@tanstack/react-start";
import { Check, KeyRound, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { changePassword, passwordRules } from "@/lib/account.functions";

export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const submitFn = useServerFn(changePassword);
  const panelRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    panelRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const failing = passwordRules.filter((r) => !r.test(next));
  const valid = failing.length === 0 && next === repeat && current.length > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      await submitFn({ data: { currentPassword: current, newPassword: next } });
      toast.success("Contraseña actualizada");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo cambiar la contraseña");
    } finally {
      setBusy(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cambiar contraseña"
      className="fixed inset-0 z-[100] grid place-items-end overflow-y-auto bg-ink/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
    >
      <form
        ref={panelRef}
        tabIndex={-1}
        onSubmit={submit}
        className="card-note max-h-[92vh] w-full max-w-md overflow-y-auto p-5 outline-none"
      >

        <div className="flex items-center gap-2">
          <KeyRound className="size-4 text-coral" />
          <p className="flex-1 font-display text-xl">Cambiar contraseña</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3">
          {(
            [
              { label: "Contraseña actual", value: current, set: setCurrent, ac: "current-password" },
              { label: "Nueva contraseña", value: next, set: setNext, ac: "new-password" },
              { label: "Repite la nueva", value: repeat, set: setRepeat, ac: "new-password" },
            ] as const
          ).map((f) => (
            <label key={f.label} className="grid gap-1.5">
              <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                {f.label}
              </span>
              <input
                type="password"
                required
                value={f.value}
                autoComplete={f.ac}
                onChange={(e) => f.set(e.target.value)}
                className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
              />
            </label>
          ))}
        </div>

        <ul className="mt-3 grid gap-1">
          {passwordRules.map((r) => {
            const ok = r.test(next);
            return (
              <li
                key={r.label}
                className={
                  ok
                    ? "flex items-center gap-1.5 text-[12px] font-semibold text-coral"
                    : "flex items-center gap-1.5 text-[12px] text-ink-soft"
                }
              >
                {ok ? <Check className="size-3.5" /> : <span className="size-3.5" />}
                {r.label}
              </li>
            );
          })}
          <li className="text-[12px] text-ink-soft">
            No puede repetir ninguna de tus últimas 5 contraseñas.
          </li>
          {repeat.length > 0 && next !== repeat && (
            <li className="text-[12px] font-semibold text-berry">Las dos contraseñas no coinciden.</li>
          )}
        </ul>

        <button
          type="submit"
          disabled={!valid || busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-50"
        >
          {busy && <Loader2 className="size-4 animate-spin" />}
          Guardar nueva contraseña
        </button>
      </form>
    </div>,
    document.body,
  );
}
