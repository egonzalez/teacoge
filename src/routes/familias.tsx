import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { History as HistoryIcon, X } from "lucide-react";

import { FamilySearch } from "@/components/FamilySearch";
import { PageShell } from "@/components/PageShell";
import { PatientAvatar } from "@/components/PatientAvatar";
import { PatientHistoryDialog } from "@/components/PatientHistory";
import { useAuth } from "@/hooks/useAuth";
import { useCanWritePatient, useIsAdmin, useIsGuardian } from "@/hooks/useRole";
import type { Patient } from "@/hooks/usePatientData";
import { formatDay } from "@/lib/logs";

export const Route = createFileRoute("/familias")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Familias · TEAcoge" },
      {
        name: "description",
        content:
          "Elige una familia y consulta solo sus personas y su historial de registros en TEAcoge.",
      },
      { property: "og:title", content: "Familias · TEAcoge" },
      {
        property: "og:description",
        content: "Cada familia con sus personas y su historial, sin mezclar información.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FamiliesPage,
});

function FamiliesPage() {
  const [family, setFamily] = useState("all");
  const [ids, setIds] = useState<Set<string> | null>(null);
  const [history, setHistory] = useState<Patient | null>(null);
  const { user } = useAuth();
  const { canOpenAdminPanel } = useIsAdmin(user?.id);
  const { isGuardian, loading: guardianLoading } = useIsGuardian(user?.id);

  return (
    <PageShell>
      {({ userId, patients, loading }) => {
        const list = isGuardian ? patients : ids ? patients.filter((p) => ids.has(p.id)) : [];

        return (
          <>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl leading-tight sm:text-3xl">{isGuardian ? "Mi familia" : "Familias"}</h1>
                {!isGuardian && !guardianLoading && <p className="mt-1 text-[14px] text-ink-soft">
                  Elige una familia para ver únicamente sus personas y su historial.
                </p>}
              </div>
              <Link
                to="/"
                aria-label="Cerrar"
                className="grid size-9 shrink-0 place-items-center rounded-md bg-cream"
              >
                <X className="size-4" />
              </Link>
            </div>

            {loading && <div className="card-note mt-4 h-24 animate-pulse" />}

            {!isGuardian && !guardianLoading && <div className="mt-4">
              <FamilySearch
                patients={patients}
                isAdmin={canOpenAdminPanel}
                value={family}
                onChange={(owner, patientIds) => {
                  setFamily(owner);
                  setIds(patientIds);
                  setHistory(null);
                }}
              />
            </div>}

            {guardianLoading ? null : !isGuardian && family === "all" ? (
              <p className="card-note p-4 text-[14px] text-ink-soft">
                Todavía no has elegido una familia.
              </p>
            ) : list.length === 0 ? (
              <p className="card-note p-4 text-[14px] text-ink-soft">
                {isGuardian ? "Todavía no tienes personas en tu familia." : "Esta familia no tiene personas visibles para ti."}
              </p>
            ) : (
              <div className="grid gap-2">
                {list.map((p) => (
                  <FamilyPatient
                    key={p.id}
                    patient={p}
                    userId={userId}
                    onHistory={() => setHistory(p)}
                  />
                ))}
              </div>
            )}

            {history && (
              <PatientHistoryDialog
                patientId={history.id}
                patientName={history.first_name}
                canWrite={false}
                onClose={() => setHistory(null)}
              />
            )}
          </>
        );
      }}
    </PageShell>
  );
}

function FamilyPatient({
  patient,
  userId,
  onHistory,
}: {
  patient: Patient;
  userId: string;
  onHistory: () => void;
}) {
  const { canWrite } = useCanWritePatient(patient.id, userId, patient.created_by);
  return (
    <div className="card-note flex items-center gap-3 p-3">
      <PatientAvatar path={patient.photo_path} name={patient.first_name} className="size-12" />
      <div className="min-w-0 flex-1">
        <p className="break-words text-[16px] font-extrabold leading-tight">{patient.first_name}</p>
        <p className="text-[12px] text-ink-soft">
          {patient.birth_date ? `Nacimiento: ${formatDay(patient.birth_date)}` : "Sin fecha de nacimiento"}
          {canWrite ? " · con permiso de edición" : " · solo lectura"}
        </p>
      </div>
      <button
        type="button"
        onClick={onHistory}
        aria-label={`Historial de ${patient.first_name}`}
        className="flex items-center gap-1.5 rounded-md bg-cream px-3 py-2 text-[13px] font-bold"
      >
        <HistoryIcon className="size-3.5" />
        Historial
      </button>
    </div>
  );
}
