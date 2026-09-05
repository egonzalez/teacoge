import { Link } from "@tanstack/react-router";

import { UserMenu } from "@/components/UserMenu";
import type { Patient } from "@/hooks/usePatientData";

import logoSrc from "/logo.png?url";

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
    <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2">
          <img
            src={logoSrc}
            alt="ContiGO"
            width={36}
            height={36}
            loading="eager"
            className="size-9 shrink-0 rounded-xl"
          />
          <span className="font-display text-base font-semibold">ContiGO</span>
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
            className="shrink-0 rounded-xl bg-coral px-3 py-2 text-[12px] font-bold text-ink"
          >
            Entrar
          </Link>
        )}
      </div>
    </header>
  );
}
