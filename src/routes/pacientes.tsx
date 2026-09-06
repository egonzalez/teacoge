import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarDays, Pencil, Plus, ShieldCheck } from "lucide-react";

import { PageShell } from "@/components/PageShell";
import { useAuth } from "@/hooks/useAuth";
import { PatientForm } from "@/components/PatientManager";
import { useIsAdmin } from "@/hooks/useRole";
import type { Patient } from "@/hooks/usePatientData";

export const Route = createFileRoute("/pacientes")({
  head: () => ({
    meta: [
      { title: "Personas registradas · ContiGO" },
      {
        name: "description",
        content:
          "Consulta, edita y elimina las personas a las que acompañas en ContiGO, con permisos de administrador para gestionar todas las fichas.",
      },
      { property: "og:title", content: "Personas registradas · ContiGO" },
      {
        property: "og:description",
        content: "Gestiona las fichas de las personas a las que acompañas: nombre, fecha de nacimiento y notas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PatientsPage,
});

const STORE_KEY = "abalog-selected-patient";

function PatientsPage() {
  const [editing, setEditing] = useState<Patient | null | "new">(null);
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin(user?.id);

  return (
    <PageShell>
      {({ userId, patients, loading }) => {
        return (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="flex-1 text-2xl sm:text-3xl">Personas</h1>
              <button
                onClick={() => setEditing("new")}
                className="flex items-center gap-2 rounded-2xl bg-coral px-4 py-3 text-[15px] font-bold text-coral-ink"
              >
                <Plus className="size-5" strokeWidth={3} />
                Añadir
              </button>
            </div>

            {isAdmin && (
              <p className="mt-3 flex items-center gap-2 rounded-xl border-2 border-mint/40 bg-mint/10 p-3 text-[13px] font-bold text-mint">
                <ShieldCheck className="size-4 shrink-0" />
                Eres administrador: puedes editar y borrar cualquier ficha.
              </p>
            )}

            {loading && <div className="card-note mt-4 h-32 animate-pulse" />}

            {!loading && patients.length === 0 && (
              <p className="card-note mt-4 p-5 text-[15px] text-ink-soft">
                Todavía no hay personas. Pulsa “Añadir” para crear la primera.
              </p>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {patients.map((p) => (
                <div key={p.id} className="card-note p-4">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[18px] font-extrabold">{p.first_name}</p>
                      {p.birth_date && (
                        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-soft">
                          <CalendarDays className="size-3.5" />
                          {new Date(p.birth_date).toLocaleDateString("es-ES")}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => setEditing(p)}
                      aria-label={`Editar ${p.first_name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
                    >
                      <Pencil className="size-4" />
                    </button>
                  </div>
                  {p.sensory_notes && (
                    <p className="mt-2 rounded-xl bg-cream p-2.5 text-[13px] font-semibold text-ink-soft">
                      {p.sensory_notes}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {editing && (
              <PatientForm
                patient={editing === "new" ? null : editing}
                canDelete={editing !== "new" && (isAdmin || editing.created_by === userId)}
                onClose={() => setEditing(null)}
                onSelect={(id) => {
                  if (typeof window !== "undefined") window.localStorage.setItem(STORE_KEY, id);
                }}
              />
            )}
          </>
        );
      }}
    </PageShell>
  );
}
