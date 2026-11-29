import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { BookOpen, FileText, History as HistoryIcon, ListOrdered, Timer, Loader2, Pencil, Plus, Repeat, Search } from "lucide-react";
import { toast } from "sonner";
import { FamilySearch } from "@/components/FamilySearch";
import { PatientHistoryDialog } from "@/components/PatientHistory";
import { PatientQuickDialog } from "@/components/PatientQuickDialog";
import { VisualSupportDialog, type SupportTab } from "@/components/VisualSupports";
import { exportSummaryPdf } from "@/lib/report";

import { AppShell } from "@/components/AppShell";
import { AuthForm } from "@/components/AuthForm";
import { LocationButton } from "@/components/LocationButton";
import { LogEditor } from "@/components/LogEditor";
import { PatientAvatar } from "@/components/PatientAvatar";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin, useIsGuardian, useProfileIdentity } from "@/hooks/useRole";
import { useAppMode } from "@/hooks/useAppMode";
import {
  KIND_ACCENT,
  KIND_LABEL,
  patientKinds,
  formatDay,
  formatTime,
  type LogKind,
  type TimelineEntry,
} from "@/lib/logs";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { patient?: string } =>
    typeof search["patient"] === "string" ? { patient: search["patient"] } : {},
  head: () => ({
    meta: [
      { title: "TEAcoge · Registros bioconductuales por voz para TEA" },
      {
        name: "description",
        content:
          "Registra por voz descanso, alimentación, esfínteres y conductas. Línea de tiempo editable y exportable a Excel y PDF para acompañar a personas con TEA.",
      },
      { property: "og:title", content: "TEAcoge · Registros bioconductuales por voz" },
      {
        property: "og:description",
        content:
          "Habla y la IA clasifica el registro: descanso, alimentación, esfínteres, medicación y conductas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LogsPage,
});

function LogsPage() {
  const { patient: requestedPatientId } = Route.useSearch();
  const { user, loading } = useAuth();
  const { isAdmin, canOpenAdminPanel } = useIsAdmin(user?.id);
  const { isGuardian } = useIsGuardian(user?.id);
  const { role } = useProfileIdentity(user?.id);
  const { schoolMode } = useAppMode();
  const canEditExisting = isAdmin || isGuardian || role === "THERAPIST";
  const showFamilyFilter = canOpenAdminPanel;
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<{ kind: LogKind; entry?: TimelineEntry } | null>(null);
  const [activeKind, setActiveKind] = useState<LogKind | null>(null);
  const [switching, setSwitching] = useState(false);
  const [editingPatient, setEditingPatient] = useState(false);
  const [historyKind, setHistoryKind] = useState<LogKind | null>(null);
  const [reporting, setReporting] = useState(false);
  const [support, setSupport] = useState<SupportTab | null>(null);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Loader2 className="size-8 animate-spin text-ink-soft" />
      </div>
    );
  }

  if (!user) return <AuthForm />;

  return (
    <AppShell requestedPatientId={requestedPatientId}>
      {({ patient, patients, logs, loading, selectPatient, canWrite, familyFilter, familyPatients, onFamilyChange }) => {
        const entries = (logs?.entries ?? []).filter((entry) => !schoolMode || entry.kind === "ABC");
        const KINDS = patientKinds(patient, { isFamily: isGuardian, isTherapist: schoolMode });
        const visiblePatients =
          familyFilter === "all" || !familyPatients
            ? patients
            : patients.filter((p) => familyPatients.has(p.id));
        const filtered = entries.filter((e) => {
          const text = `${e.title} ${e.subtitle} ${e.keywords}`.toLowerCase();
          return !term.trim() || text.includes(term.trim().toLowerCase());
        });

        return (
          <>
            {showFamilyFilter && (
              <FamilySearch
                patients={patients}
                isAdmin={canOpenAdminPanel}
                value={familyFilter}
                onChange={onFamilyChange}
              />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingPatient(true)}
                aria-label={`${isGuardian && canWrite ? "Editar" : "Ver ficha de"} ${patient.first_name}`}
                className="shrink-0 rounded-md ring-0 transition hover:ring-2 hover:ring-coral"
              >
                <PatientAvatar
                  path={patient.photo_path}
                  name={patient.first_name}
                  className="size-12"
                />
              </button>
              <h1 className="text-2xl leading-tight break-words sm:text-3xl">{patient.first_name}</h1>
              <button
                onClick={() => setSwitching((v) => !v)}
                aria-label="Cambiar de persona"
                aria-expanded={switching}
                className="grid size-9 shrink-0 place-items-center rounded-md bg-cream"
              >
                <Repeat className="size-4" />
              </button>
            </div>
            <p className="mt-1 text-[15px] text-ink-soft">
              {filtered.length} registro{filtered.length === 1 ? "" : "s"}
            </p>

            {switching && (
              <label className="mt-3 grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Cambiar de persona
                </span>
                <select
                  value={patient.id}
                  onChange={(e) => {
                    selectPatient(e.target.value);
                    setSwitching(false);
                    setActiveKind(null);
                  }}
                  className="rounded-md bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                >
                  {visiblePatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {schoolMode && (
              <button
                type="button"
                onClick={async () => {
                  const now = new Date();
                  const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
                  const monthEntries = entries.filter(
                    (e) =>
                      new Date(e.at).getTime() >= from &&
                      e.kind === "ABC",
                  );
                  setReporting(true);
                  try {
                    await exportSummaryPdf(
                      patient.first_name,
                      now.toLocaleDateString("es-ES", { month: "long", year: "numeric" }),
                      monthEntries,
                    );
                  } catch (err) {
                    toast.error(
                      err instanceof Error ? err.message : "No se pudo generar el informe",
                    );
                  }
                  setReporting(false);
                }}
                disabled={reporting}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-coral py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
              >
                {reporting ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
                Informe mensual en PDF
              </button>
            )}

            <div className="mt-4 flex items-center gap-2 rounded-md bg-cream px-3 py-2.5">
              <Search className="size-4 shrink-0 text-ink-soft" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                aria-label="Buscar registros"
                placeholder="Buscar registro…"
                className="w-full min-w-0 bg-transparent text-[16px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft"
              />
            </div>

            {loading && <div className="card-note mt-4 h-32 animate-pulse" />}


            <h2 className="sr-only">Categorías de registro</h2>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {KINDS.map((kind) => {
                const count = filtered.filter((e) => e.kind === kind).length;
                const active = activeKind === kind;
                return (
                  <div
                    key={kind}
                    onClick={() => setActiveKind(active ? null : kind)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveKind(active ? null : kind);
                      }
                    }}
                    className={`card-note flex cursor-pointer items-center gap-1.5 px-2 py-1 text-left transition ${active ? "ring-2 ring-coral" : ""}`}
                  >
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-md font-display text-[11px] font-semibold ${KIND_ACCENT[kind].tile}`}
                    >
                      {KIND_LABEL[kind][0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[13px] font-extrabold leading-none">
                        {KIND_LABEL[kind]}
                      </p>
                      <p className="text-[11px] leading-none text-ink-soft">
                        {count} reg.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHistoryKind(kind);
                      }}
                      aria-label={`Historial de ${KIND_LABEL[kind]}`}
                      className="grid size-6 shrink-0 place-items-center rounded-md bg-cream transition hover:bg-coral hover:text-coral-ink"
                    >
                      <HistoryIcon className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <h2 className="sr-only">Apoyos visuales</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {([["STORY", "Historias sociales", BookOpen], ["SEQUENCE", "Rutinas", ListOrdered], ["TIMER", "Temporizador", Timer]] as const).map(([tab, text, Icon]) => (
                <button key={tab} type="button" onClick={() => setSupport(tab)} className="card-note flex min-w-0 items-center justify-center gap-1.5 px-2 py-2 text-[13px] font-extrabold leading-tight">
                  <Icon className="size-4 shrink-0 text-coral" /> <span className="min-w-0 break-words">{text}</span>
                </button>
              ))}
            </div>
            {support && (
              <VisualSupportDialog key={`${patient.id}-${support}`} tab={support} patientId={patient.id} patientName={patient.first_name} canWrite={canWrite} onClose={() => setSupport(null)} />
            )}

            {activeKind && (() => {
              const list = filtered
                .filter((e) => e.kind === activeKind)
                .sort((a, b) => (a.at < b.at ? 1 : -1));
              return (
                <div className="card-note mt-2.5 p-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[activeKind].tile}`}
                    >
                      {KIND_LABEL[activeKind][0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[15px] font-extrabold leading-tight">
                        {KIND_LABEL[activeKind]}
                      </h2>
                      <p className="text-[12px] text-ink-soft">
                        {list.length} registro{list.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    {canWrite && (
                      <button
                        onClick={() => setEditing({ kind: activeKind })}
                        aria-label={`Añadir registro de ${KIND_LABEL[activeKind]}`}
                        className="grid size-8 shrink-0 place-items-center rounded-md bg-coral text-coral-ink"
                      >
                        <Plus className="size-4.5" strokeWidth={3} />
                      </button>
                    )}
                  </div>

                  {list.length === 0 ? (
                    <p className="mt-2 text-[13px] text-ink-soft">
                      Aún no hay registros de {KIND_LABEL[activeKind].toLowerCase()}.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {list.map((e) => (
                        <div
                          key={e.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-canvas p-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                            <p className="break-words text-[13px] text-ink-soft">
                              {formatDay(e.at)} · {formatTime(e.at)} · {e.subtitle}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <LocationButton row={e.row} />
                            {canEditExisting && canWrite && <button
                              onClick={() => setEditing({ kind: e.kind, entry: e })}
                              aria-label={`Editar registro de ${KIND_LABEL[e.kind]}`}
                              className="grid size-8 shrink-0 place-items-center rounded-md bg-cream"
                            >
                              <Pencil className="size-3.5" />
                            </button>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {editing && (
              <LogEditor
                patientId={patient.id}
                kind={editing.kind}
                entry={editing.entry}
                onClose={() => setEditing(null)}
              />
            )}

            {editingPatient && (
              <PatientQuickDialog
                patient={patient}
                currentUserId={user?.id ?? null}
                canManage={isAdmin || isGuardian}
                canWrite={canWrite}
                schoolMode={schoolMode}
                isAdmin={isAdmin}
                isFamily={role === "FAMILY"}
                onSelect={selectPatient}
                onClose={() => setEditingPatient(false)}
              />
            )}

            {historyKind && (
              <PatientHistoryDialog
                patientId={patient.id}
                patientName={patient.first_name}
                canWrite={canWrite}
                initialKind={historyKind}
                isFamily={role === "FAMILY"}
                onClose={() => setHistoryKind(null)}
              />
            )}
          </>
        );
      }}
    </AppShell>
  );
}
