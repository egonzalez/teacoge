import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { UserPlus, X } from "lucide-react";

import { ModalPortal } from "@/components/ModalPortal";
import { InviteForm } from "@/components/InviteForm";
import { InviteList } from "@/components/InviteList";

export function ShareAccess({
  patients,
  onClose,
}: {
  patients: { id: string; first_name: string }[];
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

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

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["invites"] });

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Compartir acceso"
        className="fixed inset-0 z-[100] grid place-items-end overflow-y-auto bg-ink/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
      >
        <div ref={panelRef} tabIndex={-1} className="card-note modal-panel w-full max-w-lg p-5 outline-none">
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

          <div className="mt-4 grid gap-4">
            <InviteForm patients={patients} onCreated={refresh} />
            <InviteList />
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
