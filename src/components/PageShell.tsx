import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { TopBar } from "@/components/TopBar";
import { useAuth } from "@/hooks/useAuth";
import { usePatients, type Patient } from "@/hooks/usePatientData";

const STORE_KEY = "abalog-selected-patient";

export function PageShell({
  children,
}: {
  children: (args: { userId: string; patients: Patient[]; loading: boolean }) => ReactNode;
}) {
  const { user, loading } = useAuth();
  const patients = usePatients(Boolean(user));
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setSelectedId(window.localStorage.getItem(STORE_KEY));
  }, []);

  const select = (id: string) => {
    setSelectedId(id);
    if (typeof window !== "undefined") window.localStorage.setItem(STORE_KEY, id);
  };

  const list = patients.data ?? [];

  return (
    <div className="min-h-screen">
      <TopBar
        email={user?.email ?? null}
        name={(user?.user_metadata as { full_name?: string } | undefined)?.full_name ?? null}
        patients={list}
        selectedId={selectedId}
        currentUserId={user?.id ?? null}
        onSelectPatient={select}
      />
      <main className="mx-auto max-w-5xl px-3 pt-4 pb-24 sm:px-4 sm:pt-5 lg:max-w-6xl lg:px-6">
        {loading && <div className="card-note h-40 animate-pulse" />}
        {!loading && !user && (
          <div className="card-note p-5">
            <h1 className="text-2xl">Inicia sesión</h1>
            <p className="mt-2 text-[14px] text-ink-soft">
              Necesitas entrar en TEAcoge para ver esta pantalla.
            </p>
            <Link
              to="/auth"
              className="mt-4 inline-flex rounded-2xl bg-coral px-5 py-3 text-[15px] font-bold text-coral-ink"
            >
              Entrar
            </Link>
          </div>
        )}
        {!loading && user && children({ userId: user.id, patients: list, loading: patients.isLoading })}
      </main>
    </div>
  );
}
