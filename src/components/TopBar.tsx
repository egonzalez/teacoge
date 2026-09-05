import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

export function TopBar({ email }: { email?: string | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coral font-display text-sm font-semibold text-ink">
          AB
        </span>
        <p className="min-w-0 flex-1 truncate font-display text-base font-semibold">AutoABC Log</p>
        {email ? (
          <button
            onClick={signOut}
            aria-label="Cerrar sesión"
            className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-ink/10 bg-cream px-2.5 py-2 text-[12px] font-bold"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        ) : (
          <Link
            to="/auth"
            className="shrink-0 rounded-xl bg-coral px-3 py-2 text-[12px] font-bold text-ink"
          >
            Entrar
          </Link>
        )}
      </div>
    </header>
  );
}
