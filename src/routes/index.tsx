import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Repeat, Search, Users } from "lucide-react";
import { PatientQuickDialog } from "@/components/PatientQuickDialog";

import { AppShell } from "@/components/AppShell";
import { AuthForm } from "@/components/AuthForm";
import { LocationButton } from "@/components/LocationButton";
import { LogEditor } from "@/components/LogEditor";
import { PatientAvatar } from "@/components/PatientAvatar";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin, useIsGuardian, useProfileIdentity } from "@/hooks/useRole";
import { supabase } from "@/integrations/supabase/client";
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
  const { user, loading } = useAuth();
  const { isAdmin, canOpenAdminPanel } = useIsAdmin(user?.id);
  const { isGuardian } = useIsGuardian(user?.id);
  const { role } = useProfileIdentity(user?.id);
  const canEditExisting = isAdmin || isGuardian;
  const showFamilyFilter = canOpenAdminPanel || role === "THERAPIST" || role === "EDUCATOR";
  const [term, setTerm] = useState("");
  const [familyFilter, setFamilyFilter] = useState("all");
  const [familyPatients, setFamilyPatients] = useState<Set<string> | null>(null);
  const [editing, setEditing] = useState<{ kind: LogKind; entry?: TimelineEntry } | null>(null);
  const [activeKind, setActiveKind] = useState<LogKind | null>(null);
  const [switching, setSwitching] = useState(false);
  const [editingPatient, setEditingPatient] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-8 animate-spin text-ink-soft" />
      </div>
    );
  }

  if (!user) return <AuthForm />;

  return (
    <AppShell>
      {({ patient, patients, logs, loading, selectPatient }) => {
        const entries = logs?.entries ?? [];
        const KINDS = patientKinds(patient);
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
                onChange={(ownerId: string, patientIds: Set<string> | null) => {
                  setFamilyFilter(ownerId);
                  setFamilyPatients(patientIds);
                  const group =
                    ownerId === "all" || !patientIds
                      ? patients
                      : patients.filter((p) => patientIds.has(p.id));
                  const first = group[0];
                  if (first && !group.some((p) => p.id === patient.id)) {
                    selectPatient(first.id);
                  }
                }}
              />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingPatient(true)}
                aria-label={`Editar ${patient.first_name}`}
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
                  <button
                    key={kind}
                    onClick={() => setActiveKind(active ? null : kind)}
                    className={`card-note flex items-center gap-2 p-2 text-left transition ${active ? "ring-2 ring-coral" : ""}`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-semibold ${KIND_ACCENT[kind].tile}`}
                    >
                      {KIND_LABEL[kind][0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[14px] font-extrabold leading-tight">
                        {KIND_LABEL[kind]}
                      </p>
                      <p className="text-[12px] text-ink-soft">
                        {count} reg.
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeKind && (() => {
              const list = filtered
                .filter((e) => e.kind === activeKind)
                .sort((a, b) => (a.at < b.at ? 1 : -1));
              return (
                <div className="card-note mt-3 p-3">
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
                    <button
                      onClick={() => setEditing({ kind: activeKind })}
                      aria-label={`Añadir registro de ${KIND_LABEL[activeKind]}`}
                      className="grid size-8 shrink-0 place-items-center rounded-md bg-coral text-coral-ink"
                    >
                      <Plus className="size-4.5" strokeWidth={3} />
                    </button>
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
                          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-canvas p-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-[16px] font-bold leading-tight">{e.title}</p>
                            <p className="break-words text-[13px] text-ink-soft">
                              {formatDay(e.at)} · {formatTime(e.at)} · {e.subtitle}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <LocationButton row={e.row} />
                            {canEditExisting && <button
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
                canManage={canEditExisting}
                onSelect={selectPatient}
                onClose={() => setEditingPatient(false)}
              />
            )}
          </>
        );
      }}
    </AppShell>
  );
}

/** Buscador de madres, padres y tutores para terapeutas, docentes y administradores. */
function FamilySearch({
  patients,
  isAdmin,
  value,
  onChange,
}: {
  patients: { id: string; created_by: string }[];
  isAdmin: boolean;
  value: string;
  onChange: (ownerId: string, patientIds: Set<string> | null) => void;
}) {
  const [term, setTerm] = useState("");
  const patientIds = patients.map((p) => p.id);

  const query = useQuery({
    queryKey: ["family-access", patientIds.slice().sort().join(","), isAdmin],
    enabled: patientIds.length > 0,
    queryFn: async () => {
      const accessByOwner = new Map<string, Set<string>>();
      const add = (uid: string, pid: string) => {
        if (!accessByOwner.has(uid)) accessByOwner.set(uid, new Set());
        accessByOwner.get(uid)!.add(pid);
      };
      // Quien creó la persona tiene acceso implícito.
      for (const p of patients) add(p.created_by, p.id);
      const { data: access, error } = await supabase
        .from("patient_access")
        .select("patient_id, user_id")
        .in("patient_id", patientIds);
      if (error) throw new Error(error.message);
      for (const row of access ?? []) add(row.user_id, row.patient_id);

      let q = supabase
        .from("profiles")
        .select("id, full_name, surname, relation")
        .eq("role", "FAMILY");
      if (!isAdmin) q = q.in("id", [...accessByOwner.keys()]);
      const { data: profs, error: pErr } = await q;
      if (pErr) throw new Error(pErr.message);

      const families = (profs ?? [])
        .filter((p) => isAdmin || accessByOwner.has(p.id))
        .map((p) => ({
          id: p.id,
          label:
            [
              p.relation,
              [p.full_name, p.surname].filter(Boolean).join(" ").trim(),
            ]
              .filter(Boolean)
              .join(" · ") || "Familia",
        }))
        .sort((a, b) => a.label.localeCompare(b.label, "es"));
      return { families, accessByOwner };
    },
  });

  const data = query.data;
  const accessByOwner = data?.accessByOwner;

  // Si cambian los datos, refresca el conjunto de personas de la familia elegida.
  useEffect(() => {
    if (value !== "all" && accessByOwner) {
      onChange(value, accessByOwner.get(value) ?? new Set());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessByOwner, value]);

  const list = (data?.families ?? []).filter(
    (f) => !term.trim() || f.label.toLowerCase().includes(term.trim().toLowerCase()),
  );

  return (
    <div className="mb-3 grid gap-2">
      <div className="flex items-center gap-2 rounded-md bg-cream px-3 py-2.5">
        <Search className="size-4 shrink-0 text-ink-soft" />
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Buscar madre, padre o tutor"
          placeholder="Buscar madre, padre o tutor…"
          className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft"
        />
      </div>
      <label className="flex items-center gap-2 rounded-md bg-cream px-3 py-2.5">
        <Users className="size-4 shrink-0 text-ink-soft" />
        <span className="shrink-0 text-[13px] font-bold text-ink-soft">Familia</span>
        <select
          value={value}
          onChange={(e) => {
            const id = e.target.value;
            onChange(id, id === "all" ? null : (accessByOwner?.get(id) ?? new Set()));
          }}
          aria-label="Elegir familia"
          className="w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none"
        >
          <option value="all">Todas las familias</option>
          {list.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
