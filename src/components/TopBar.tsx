import { Link } from "@tanstack/react-router";

import { UserMenu } from "@/components/UserMenu";
import type { Patient } from "@/hooks/usePatientData";

export function TopBar({
  email,
  name,
  patients = [],
  selectedId = null,
  currentUserId = null,
  onSelectPatient,
}: {
  email?: string | null;
  name?: string | null;
  patients?: Patient[];
  selectedId?: string | null;
  currentUserId?: string | null;
  onSelectPatient?: ((id: string) => void) | undefined;
}) {
  return (
    <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3 lg:max-w-6xl lg:px-6">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2">
          <img
            src="/logo.png"
            alt="TEAcoge"
            width={36}
            height={36}
            loading="eager"
            className="size-9 shrink-0 rounded-2xl object-contain"
          />
          <span className="font-display text-base font-semibold">TEAcoge</span>
        </Link>
        <span className="min-w-0 flex-1" />
        {email ? (
          <UserMenu
            email={email}
            name={name ?? null}
            patients={patients}
            selectedId={selectedId}
            currentUserId={currentUserId}
            onSelectPatient={onSelectPatient}
          />
        ) : (
          <Link
            to="/auth"
            className="shrink-0 rounded-2xl bg-coral px-3 py-2 text-[12px] font-bold text-coral-ink"
          >
            Entrar
          </Link>
        )}
      </div>
    </header>
  );
}
