import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Users, LineChart, Heart } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

const TABS = [
  { to: "/", label: "Familia", Icon: Users },
  { to: "/profesional", label: "Profesional", Icon: LineChart },
  { to: "/tea", label: "Mi día", Icon: Heart },
] as const;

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
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coral font-display text-sm font-semibold text-cream">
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
            className="shrink-0 rounded-xl bg-coral px-3 py-2 text-[12px] font-bold text-cream"
          >
            Entrar
          </Link>
        )}
      </div>

      <nav className="mx-auto max-w-5xl px-4 pb-2">
        <div className="grid grid-cols-3 gap-2">
          {TABS.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-ink/10 bg-cream px-2 py-2.5 text-[12px] font-bold sm:text-[13px]"
              activeProps={{
                className:
                  "flex items-center justify-center gap-1.5 rounded-xl border-2 border-coral bg-coral px-2 py-2.5 text-[12px] font-bold text-cream sm:text-[13px]",
              }}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
