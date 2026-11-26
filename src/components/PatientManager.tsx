import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Eye,
  History as HistoryIcon,
  Loader2,
  Pencil,
  Pill,
  Plus,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { ModalPortal } from "@/components/ModalPortal";
import { PHOTO_BUCKET, PatientAvatar } from "@/components/PatientAvatar";
import { MedicationPlanDialog } from "@/components/MedicationPlan";
import { PatientAccessDialog } from "@/components/PatientAccess";
import { PatientHistoryDialog } from "@/components/PatientHistory";
import { SpanishDateInput } from "@/components/SpanishDateTimeInput";
import { FileInput } from "@/components/FileInput";

import { supabase } from "@/integrations/supabase/client";
import { listPendingInvites } from "@/lib/access.functions";
import { FamilySearch } from "@/components/FamilySearch";
import { useIsAdmin, useProfileIdentity } from "@/hooks/useRole";
import { useAuth } from "@/hooks/useAuth";
import { canEditPatientProfile, isParentProfile } from "@/lib/parentAccess";
import type { Patient } from "@/hooks/usePatientData";
import {
  BEHAVIORS,
  SENSORY_AREAS,
  behaviorLabel,
  parseBehaviors,
  parseSensory,
  sensoryLabel,
} from "@/lib/sensory";
import { ALL_KINDS, KIND_LABEL, type LogKind } from "@/lib/logs";

const INVITE_ROLE_LABEL: Record<string, string> = {
  FAMILY: "Madre o Padre",
  THERAPIST: "Terapeuta",
  EDUCATOR: "Docente",
  SUPPORT: "Apoyo",
  PATIENT_TEA: "Persona TEA",
};

export function PatientsDialog({
  patients,
  selectedId,
  currentUserId,
  canCreate = true,
  canManage = true,
  onSelect,
  onClose,
}: {
  patients: Patient[];
  selectedId: string | null;
  currentUserId: string | null;
  canCreate?: boolean;
  canManage?: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState<Patient | null | "new">(null);
  const [sharing, setSharing] = useState<Patient | null>(null);
  const [meds, setMeds] = useState<Patient | null>(null);
  const [history, setHistory] = useState<Patient | null>(null);
  const busyChild = Boolean(editing || sharing || meds || history);

  const { canOpenAdminPanel } = useIsAdmin(currentUserId ?? undefined);
  const { role, relation } = useProfileIdentity(currentUserId ?? undefined);
  const parent = isParentProfile(role, relation);
  const showFamilyFilter = canOpenAdminPanel;

  const [familyFilter, setFamilyFilter] = useState("all");
  const [familyPatients, setFamilyPatients] = useState<Set<string> | null>(null);
  const visiblePatients =
    familyFilter === "all" || !familyPatients
      ? patients
      : patients.filter((p) => familyPatients.has(p.id));

  const myAccess = useQuery({
    queryKey: ["my-access", currentUserId],
    enabled: Boolean(currentUserId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patient_access")
        .select("patient_id, can_write")
        .eq("user_id", currentUserId ?? "");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const canWriteFor = (p: Patient) =>
    canOpenAdminPanel ||
    p.created_by === currentUserId ||
    Boolean(myAccess.data?.find((a) => a.patient_id === p.id)?.can_write);

  const loadPending = useServerFn(listPendingInvites);
  const patientIds = patients.map((p) => p.id);
  const pending = useQuery({
    queryKey: ["pending-invites", patientIds.join(",")],
    enabled: patientIds.length > 0,
    queryFn: () => loadPending({ data: { patientIds } }),
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyChild) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busyChild, onClose]);

  return (
    <>
      <ModalPortal>
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <div onClick={(e) => e.stopPropagation()} className="card-note modal-panel w-full max-w-md p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">Personas</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
              >
                <X className="size-4" />
              </button>
            </div>

            {showFamilyFilter && (
              <div className="mt-3">
                <FamilySearch
                  patients={patients}
                  isAdmin={canOpenAdminPanel}
                  value={familyFilter}
                  onChange={(ownerId, patientIds) => {
                    setFamilyFilter(ownerId);
                    setFamilyPatients(patientIds);
                  }}
                />
              </div>
            )}

            <div className="mt-3 grid gap-2">
              {visiblePatients.map((p) => {
                const on = p.id === selectedId;
                const owner = p.created_by === currentUserId;
                const canEdit = canEditPatientProfile(role, relation, canWriteFor(p));
                const areas = parseSensory(p.sensory_difficulties);
                const behaviors = parseBehaviors(p.behaviors);
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-2.5 ${
                      on ? "bg-coral/10 ring-2 ring-coral" : "bg-canvas"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(p.id);
                          onClose();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
                      >
                        {on ? (
                          <Check className="size-4 shrink-0 text-coral" strokeWidth={3} />
                        ) : (
                          <span className="size-4 shrink-0" />
                        )}
                        <PatientAvatar path={p.photo_path} name={p.first_name} className="size-9" />
                        <span className="break-words text-[15px] font-bold">{p.first_name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(p)}
                        aria-label={`${canEdit ? "Editar" : "Ver ficha de"} ${p.first_name}`}
                        className="grid size-9 shrink-0 place-items-center rounded-2xl bg-cream"
                      >
                        {canEdit ? <Pencil className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>


                    {(areas.length > 0 || behaviors.length > 0) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {areas.map((a) => (
                          <span
                            key={a.area}
                            className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-bold text-ink-soft"
                          >
                            {sensoryLabel(a.area)}
                          </span>
                        ))}
                        {behaviors.map((b) => (
                          <span
                            key={`b-${b.area}`}
                            className="rounded-full bg-coral/15 px-2 py-0.5 text-[11px] font-bold text-ink-soft"
                          >
                            {behaviorLabel(b.area)}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {parent && (
                        <button
                          type="button"
                          onClick={() => setMeds(p)}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2 text-[12px] font-bold"
                        >
                          <Pill className="size-3.5" />
                          Medicación
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setHistory(p)}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2 text-[12px] font-bold"
                      >
                        <HistoryIcon className="size-3.5" />
                        Historial
                      </button>
                      {canManage && owner ? (
                        <button
                          type="button"
                          onClick={() => setSharing(p)}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2 text-[12px] font-bold"
                        >
                          <UserPlus className="size-3.5" />
                          Accesos
                        </button>
                      ) : canManage ? (
                        <span className="grid place-items-center rounded-xl bg-cream px-2 py-2 text-[12px] font-semibold text-ink-soft">
                          Acceso compartido
                        </span>
                      ) : null}
                    </div>

                    {(pending.data ?? [])
                      .filter((i) => i.patientId === p.id)
                      .map((i) => (
                        <div
                          key={`${i.patientId}-${i.code}`}
                          className="mt-2 rounded-2xl border-2 border-dashed border-ink/20 bg-cream p-2.5"
                        >
                          <p className="break-words text-[13px] font-bold">
                            {i.name ?? i.email ?? "Invitación"}{" "}
                            <span className="text-berry">· Inactivo</span>
                          </p>
                          <p className="break-words text-[12px] text-ink-soft">
                            {i.email ?? "sin correo"}
                            {i.role ? ` · ${INVITE_ROLE_LABEL[i.role] ?? i.role}` : ""}
                          </p>
                          <p className="text-[12px] text-ink-soft">
                            Invitación pendiente · {i.canWrite ? "Edición" : "Ver"}
                          </p>
                        </div>
                      ))}
                  </div>
                );
              })}

              {canCreate ? (
                <button
                  type="button"
                  onClick={() => setEditing("new")}
                  className="mt-1 flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink"
                >
                  <Plus className="size-5" strokeWidth={3} />
                  Añadir persona
                </button>
              ) : (
                <p className="mt-1 rounded-2xl bg-cream p-3 text-[13px] font-bold text-ink-soft">
                  Solo las madres o los padres pueden crear personas nuevas.
                </p>
              )}
            </div>
          </div>
        </div>
      </ModalPortal>

      {editing && (
        <PatientForm
          patient={editing === "new" ? null : editing}
          canDelete={editing !== "new" && (editing.created_by === currentUserId || canManage)}
          readOnly={!parent || (editing !== "new" && !canWriteFor(editing))}
          lockIdentity={editing !== "new" && !canManage}
          onClose={() => setEditing(null)}
          onSelect={onSelect}
        />
      )}

      {sharing && (
        <PatientAccessDialog
          patientId={sharing.id}
          patientName={sharing.first_name}
          onClose={() => setSharing(null)}
        />
      )}

      {meds && parent && (
        <MedicationPlanDialog
          patientId={meds.id}
          patientName={meds.first_name}
          canManage={canManage}
          onClose={() => setMeds(null)}
        />
      )}

      {history && (
        <PatientHistoryDialog
          patientId={history.id}
          patientName={history.first_name}
          canWrite={canWriteFor(history)}
          onClose={() => setHistory(null)}
        />
      )}
    </>
  );
}

export function PatientForm({
  patient,
  canDelete,
  readOnly: readOnlyProp = false,
  lockIdentity = false,
  onClose,
  onSelect,
}: {
  patient: Patient | null;
  canDelete: boolean;
  readOnly?: boolean;
  lockIdentity?: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const { user } = useAuth();
  const { role, relation } = useProfileIdentity(user?.id);
  const readOnly = readOnlyProp || !isParentProfile(role, relation);
  const parts = (patient?.first_name ?? "").trim().split(/\s+/);
  const [name, setName] = useState(parts[0] ?? "");
  const [surname, setSurname] = useState(parts.slice(1).join(" "));
  const [birth, setBirth] = useState(patient?.birth_date ?? "");
  const [sex, setSex] = useState(patient?.sex ?? "");
  const [kinds, setKinds] = useState<LogKind[]>(() => {
    const saved = patient?.enabled_kinds;
    if (saved != null) return ALL_KINDS.filter((k) => saved.includes(k));
    return ALL_KINDS;
  });
  const [notes, setNotes] = useState(patient?.sensory_notes ?? "");
  const [areas, setAreas] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const item of parseSensory(patient?.sensory_difficulties)) out[item.area] = item.notes;
    return out;
  });
  const [behaviors, setBehaviors] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const item of parseBehaviors(patient?.behaviors)) out[item.area] = item.notes;
    return out;
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const queryClient = useQueryClient();

  const pickPhoto = (file: File | null) => {
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : null);
  };

  const uploadPhoto = async (patientId: string) => {
    if (!photoFile) return;
    const ext = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${patientId}/foto-${Date.now()}.${ext}`;
    const up = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, photoFile, { upsert: true, contentType: photoFile.type });
    if (up.error) {
      toast.error("No se pudo guardar la foto");
      return;
    }
    await supabase.from("patients").update({ photo_path: path }).eq("id", patientId);
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["patients"] });

  const toggle =
    (setter: React.Dispatch<React.SetStateAction<Record<string, string>>>) => (key: string) =>
      setter((prev) => {
        if (key in prev) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return { ...prev, [key]: "" };
      });

  const toggleArea = toggle(setAreas);
  const toggleBehavior = toggle(setBehaviors);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!name.trim() || !surname.trim()) return;
    setBusy(true);
    const fullName = `${name.trim()} ${surname.trim()}`;
    const identity =
      lockIdentity && patient ? {} : { first_name: fullName, sex: sex || null };
    const values = {
      ...identity,
      birth_date: birth || null,
      enabled_kinds: ALL_KINDS.filter(
        (k) => kinds.includes(k) && (k !== "PERIOD" || sex === "FEMALE"),
      ),
      sensory_notes: notes.trim() || null,
      sensory_difficulties: Object.entries(areas).map(([area, value]) => ({
        area,
        notes: value.trim(),
      })),
      behaviors: Object.entries(behaviors).map(([area, value]) => ({
        area,
        notes: value.trim(),
      })),
    };

    const { data: auth } = await supabase.auth.getUser();
    const createdBy = auth.user?.id;
    if (!patient && !createdBy) {
      setBusy(false);
      toast.error("Vuelve a iniciar sesión para añadir personas");
      return;
    }
    const res = patient
      ? await supabase.from("patients").update(values).eq("id", patient.id)
      : await supabase
          .from("patients")
          .insert({ ...values, first_name: fullName, created_by: createdBy! });
    if (res.error) {
      setBusy(false);
      toast.error(res.error.message);
      return;
    }
    if (patient) await uploadPhoto(patient.id);
    if (!patient) {
      const { data: created } = await supabase
        .from("patients")
        .select("id")
        .eq("first_name", fullName)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (created?.id) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", createdBy!)
          .maybeSingle();
        await supabase.from("patient_access").upsert(
          {
            patient_id: created.id,
            user_id: createdBy!,
            can_read: true,
            can_write: true,
            can_view_analytics: true,
            role: (profile?.role as "FAMILY" | "THERAPIST" | "EDUCATOR" | "SUPPORT") ?? "FAMILY",
          },
          { onConflict: "patient_id,user_id" },
        );
        await uploadPhoto(created.id);
        onSelect(created.id);
      }
    }
    setBusy(false);
    await refresh();
    toast.success(patient ? "Persona actualizada" : "Persona añadida");
    onClose();
  };

  const remove = async () => {
    if (!patient || readOnly) return;
    setBusy(true);
    const { error } = await supabase.from("patients").delete().eq("id", patient.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
    toast.success("Persona eliminada");
    onClose();
  };

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[110] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center">
      <form onSubmit={readOnly ? (e) => e.preventDefault() : save} className="card-note modal-panel w-full max-w-md p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl">
            {patient ? (readOnly ? "Ficha de la persona" : "Editar persona") : "Nueva persona"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
          >
            <X className="size-4" />
          </button>
        </div>

        <fieldset disabled={readOnly} className="mt-3 grid gap-3">
          {readOnly ? (
            <p className="rounded-2xl bg-cream p-3 text-[13px] font-bold text-ink-soft">
              Con permiso de solo ver no puedes modificar esta ficha.
            </p>
          ) : lockIdentity && patient ? (
            <p className="rounded-2xl bg-cream p-3 text-[13px] font-bold text-ink-soft">
              Solo las madres o los padres pueden cambiar el nombre, los apellidos y el sexo.
            </p>
          ) : null}
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Nombre
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={lockIdentity}
              placeholder="Mateo"
              className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none disabled:opacity-70"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Apellidos
            </span>
            <input
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              required
              disabled={lockIdentity}
              placeholder="García"
              className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none disabled:opacity-70"
            />
          </label>

          <div className="flex items-center gap-3">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Foto elegida"
                className="size-16 shrink-0 rounded-md object-cover"
              />
            ) : (
              <PatientAvatar
                path={patient?.photo_path ?? null}
                name={patient?.first_name ?? "la persona"}
                className="size-16"
              />
            )}
            {!readOnly && (
              <label className="grid flex-1 gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Foto (opcional)
                </span>
                <FileInput
                  value={photoFile}
                  onChange={pickPhoto}
                  label="Elegir foto"
                  showFileName
                />
              </label>
            )}
          </div>

          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Fecha de nacimiento (opcional)
            </span>
            <SpanishDateInput
              value={birth}
              onChange={setBirth}
              className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
            />
          </label>

          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Sexo
            </span>
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value)}
              disabled={lockIdentity}
              className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none disabled:opacity-70"
            >
              <option value="">Sin indicar</option>
              <option value="FEMALE">Mujer</option>
              <option value="MALE">Hombre</option>
            </select>
          </label>

          <div className="grid gap-2">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Qué se registra
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_KINDS.filter((k) => k !== "PERIOD" || sex === "FEMALE").map((k) => {
                const on = kinds.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setKinds((prev) =>
                        prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k],
                      )
                    }
                    className={
                      on
                        ? "rounded-full border-2 border-coral bg-coral/15 px-3 py-1.5 text-[12px] font-bold"
                        : "rounded-full bg-cream px-3 py-1.5 text-[12px] font-semibold text-ink-soft"
                    }
                  >
                    {KIND_LABEL[k]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Dificultades sensoriales
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SENSORY_AREAS.map((a) => {
                const on = a.key in areas;
                return (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => toggleArea(a.key)}
                    aria-pressed={on}
                    className={
                      on
                        ? "rounded-full border-2 border-coral bg-coral/15 px-3 py-1.5 text-[12px] font-bold"
                        : "rounded-full bg-cream px-3 py-1.5 text-[12px] font-semibold text-ink-soft"
                    }
                  >
                    {a.label}
                  </button>
                );
              })}
            </div>
            {SENSORY_AREAS.filter((a) => a.key in areas).map((a) => (
              <label key={a.key} className="grid gap-1">
                <span className="text-[11px] font-bold text-ink-soft">{a.label}</span>
                <input
                  value={areas[a.key] ?? ""}
                  onChange={(e) => setAreas((prev) => ({ ...prev, [a.key]: e.target.value }))}
                  placeholder="Qué le ocurre y qué le ayuda…"
                  className="rounded-2xl bg-canvas px-3 py-2 text-[14px] font-semibold outline-none"
                />
              </label>
            ))}
          </div>

          <div className="grid gap-2">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Conductas
            </span>
            <div className="flex flex-wrap gap-1.5">
              {BEHAVIORS.map((b) => {
                const on = b.key in behaviors;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => toggleBehavior(b.key)}
                    aria-pressed={on}
                    title={b.hint}
                    className={
                      on
                        ? "rounded-full border-2 border-coral bg-coral/15 px-3 py-1.5 text-[12px] font-bold"
                        : "rounded-full bg-cream px-3 py-1.5 text-[12px] font-semibold text-ink-soft"
                    }
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
            {BEHAVIORS.filter((b) => b.key in behaviors).map((b) => (
              <label key={b.key} className="grid gap-1">
                <span className="text-[11px] font-bold text-ink-soft">{b.label}</span>
                <span className="text-[11px] font-semibold text-ink-soft/80">{b.hint}</span>
                <input
                  value={behaviors[b.key] ?? ""}
                  onChange={(e) =>
                    setBehaviors((prev) => ({ ...prev, [b.key]: e.target.value }))
                  }
                  placeholder="Cuándo aparece, con qué frecuencia…"
                  className="rounded-2xl bg-canvas px-3 py-2 text-[14px] font-semibold outline-none"
                />
              </label>
            ))}
          </div>

          <label className="grid gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              Otras notas y apoyos
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Se calma con presión profunda, necesita anticipación…"
              className="rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
            />
          </label>
        </fieldset>

        {patient && !canDelete && !readOnly && (
          <p className="mt-3 rounded-2xl bg-cream p-3 text-[13px] font-bold text-ink-soft">
            Solo quien creó esta persona puede eliminarla.
          </p>
        )}

        {confirm && (
          <p className="mt-3 rounded-2xl border-2 border-berry/40 bg-berry/10 p-3 text-[13px] font-bold text-berry">
            Se borrarán también todos sus registros. Pulsa otra vez la papelera para confirmar.
          </p>
        )}

        <div className="mt-4 flex gap-2">
          {readOnly ? (
            <button
              type="button"
              onClick={onClose}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink"
            >
              Cerrar
            </button>
          ) : (
            <button
              type="submit"
              disabled={busy || !name.trim() || !surname.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {patient ? "Guardar cambios" : "Añadir persona"}
            </button>
          )}
          {patient && canDelete && !readOnly && (
            <button
              type="button"
              onClick={() => (confirm ? remove() : setConfirm(true))}
              disabled={busy}
              aria-label="Eliminar persona"
              className="grid w-14 place-items-center rounded-2xl border-2 border-berry bg-berry/10 text-berry disabled:opacity-60"
            >
              <Trash2 className="size-5" />
            </button>
          )}
        </div>
      </form>
    </div>
    </ModalPortal>
  );
}
