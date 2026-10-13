import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { claimMyInvites } from "@/lib/invites.functions";
import { toast } from "sonner";

import { FamilySearch } from "@/components/FamilySearch";
import { MicFab } from "@/components/MicFab";
import { TopBar } from "@/components/TopBar";
import { SpanishDateInput } from "@/components/SpanishDateTimeInput";

import { ExportProvider } from "@/lib/exportContext";
import { useAuth } from "@/hooks/useAuth";
import { useCanWritePatient, useIsAdmin, useIsGuardian } from "@/hooks/useRole";
import { usePatientLogs, usePatients, type Patient, type PatientLogs } from "@/hooks/usePatientData";
import { useAllReminders, useReminderAlarms } from "@/hooks/useReminders";
import { supabase } from "@/integrations/supabase/client";
import { useAppMode } from "@/hooks/useAppMode";
import { useFamilySync } from "@/hooks/useFamilySync";

const STORE_KEY = "abalog-selected-patient";

type ShellRender = (args: {
  patient: Patient;
  patients: Patient[];
  logs: PatientLogs | undefined;
  loading: boolean;
  selectPatient: (id: string) => void;
  canWrite: boolean;
  familyFilter: string;
  familyPatients: Set<string> | null;
  onFamilyChange: (ownerId: string, patientIds: Set<string> | null) => void;
}) => ReactNode;

export function AppShell({
  children,
  contrast = false,
}: {
  children: ShellRender;
  contrast?: boolean;
}) {
  const { user, loading: authLoading } = useAuth();
  const claim = useServerFn(claimMyInvites);
  const { schoolMode } = useAppMode();
  const { isGuardian } = useIsGuardian(user?.id);
  const { isAdmin, canOpenAdminPanel, loading: adminLoading } = useIsAdmin(user?.id);
  const canCreate = isGuardian || isAdmin;
  const patients = usePatients(Boolean(user));
  useFamilySync(Boolean(user));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = patients.data ?? [];
  // Los administradores empiezan sin ninguna persona abierta.
  const patient =
    list.find((p) => p.id === selectedId) ?? (canOpenAdminPanel ? undefined : list[0]);
  const logs = usePatientLogs(patient?.id);
  const { canWrite } = useCanWritePatient(patient?.id, user?.id, patient?.created_by);

  const [familyFilter, setFamilyFilter] = useState("all");
  const [familyPatients, setFamilyPatients] = useState<Set<string> | null>(null);

  // Avisos de recordatorios en el dispositivo.
  const allReminders = useAllReminders(Boolean(user));
  useReminderAlarms(
    allReminders.data ?? [],
    (id) => list.find((p) => p.id === id)?.first_name ?? "",
  );

  // Al entrar, aplica cualquier invitación pendiente de este correo para que la
  // persona invitada vea sus personas asignadas aunque no venga del enlace.
  useEffect(() => {
    if (!user) return;
    let active = true;
    void claim({})
      .then((res) => {
        if (active && res && res.granted > 0) void patients.refetch();
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (typeof window === "undefined" || adminLoading) return;
    if (canOpenAdminPanel) {
      window.localStorage.removeItem(STORE_KEY);
      return;
    }
    const stored = window.localStorage.getItem(STORE_KEY);
    if (stored) setSelectedId(stored);
  }, [adminLoading, canOpenAdminPanel]);

  const select = (id: string) => {
    setSelectedId(id);
    if (typeof window !== "undefined" && !canOpenAdminPanel)
      window.localStorage.setItem(STORE_KEY, id);
  };

  const onFamilyChange = (ownerId: string, patientIds: Set<string> | null) => {
    setFamilyFilter(ownerId);
    setFamilyPatients(patientIds);
    // Solo abre una persona cuando se elige una familia concreta.
    if (ownerId !== "all" && patientIds && patientIds.size > 0) {
      const group = list.filter((p) => patientIds.has(p.id));
      const first = group[0];
      if (first) select(first.id);
    }
  };

  return (
    <ExportProvider
      value={
        patient ? { patientName: patient.first_name, entries: logs.data?.entries ?? [] } : null
      }
    >
    <div className={contrast ? "tea-contrast min-h-dvh" : "min-h-dvh"}>
      <TopBar
        email={user?.email ?? null}
        name={(user?.user_metadata as { full_name?: string } | undefined)?.full_name ?? null}
        patients={list}
        selectedId={patient?.id ?? null}
        currentUserId={user?.id ?? null}
        onSelectPatient={select}
      />
      <main className="mx-auto max-w-5xl px-3 pt-4 pb-32 sm:px-4 sm:pt-5 lg:max-w-6xl lg:px-6 short:pb-24">
        {authLoading && <div className="card-note h-40 animate-pulse" />}

        {!authLoading && !user && <SignInPrompt />}

        {!authLoading && user && patients.isLoading && (
          <div className="card-note h-40 animate-pulse" />
        )}

        {!authLoading && user && !patients.isLoading && !patient && (
          canOpenAdminPanel ? (
            <div className="grid gap-3">
              <div className="card-note p-5">
                <h1 className="text-2xl">Elige una familia</h1>
                <p className="mt-2 text-[14px] text-ink-soft">
                  Busca a la madre o el padre y selecciona la familia para ver sus personas.
                </p>
              </div>
              <FamilySearch
                patients={list}
                isAdmin={canOpenAdminPanel}
                value={familyFilter}
                onChange={onFamilyChange}
              />
            </div>
          ) : canCreate ? (
            <CreatePatient onCreated={() => patients.refetch()} />
          ) : (
            <WaitForAccess />
          )
        )}

        {!authLoading && user && patient && (
          <>
            {children({
              patient,
              patients: list,
              logs: logs.data,
              loading: logs.isLoading,
              selectPatient: select,
              canWrite,
              familyFilter,
              familyPatients,
              onFamilyChange,
            })}
            {canWrite && <MicFab patientId={patient.id} schoolMode={schoolMode} />}
          </>
        )}

      </main>
    </div>
    </ExportProvider>
  );
}


function WaitForAccess() {
  return (
    <div className="card-note p-5">
      <h1 className="text-2xl">Aún no tienes personas asignadas</h1>
      <p className="mt-2 text-[14px] text-ink-soft">
        Con perfil de Terapeuta o Docente no puedes crear personas. La madre o el padre
        legal debe darte acceso desde su pantalla de Personas usando tu correo.
      </p>
    </div>
  );
}

function SignInPrompt() {
  return (
    <div className="card-note p-5">
      <h1 className="text-2xl">Bitácora bioconductual por voz</h1>
      <p className="mt-2 text-[14px] text-ink-soft">
        Inicia sesión para registrar por voz y ver la línea de tiempo de la persona a la que acompañas.
      </p>
      <Link
        to="/auth"
        className="mt-4 inline-flex rounded-2xl bg-coral px-5 py-3 text-[15px] font-bold text-coral-ink"
      >
        Entrar o registrarse
      </Link>
    </div>
  );
}

function CreatePatient({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [birth, setBirth] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim() || !surname.trim()) return;
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setSaving(false);
      toast.error("Vuelve a iniciar sesión para crear el perfil");
      return;
    }
    const fullName = `${name.trim()} ${surname.trim()}`;
    // Asegura que el perfil exista (si no, las reglas de acceso bloquean el alta).
    const meta = auth.user.user_metadata as
      | { full_name?: string; surname?: string; role?: string; relation?: string }
      | undefined;
    // Conserva el perfil existente (p. ej. Administrador); solo crea si falta.
    const { data: existing } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", auth.user.id)
      .maybeSingle();
    await supabase.from("profiles").upsert(
      {
        id: auth.user.id,
        email: auth.user.email ?? null,
        full_name: meta?.full_name ?? null,
        surname: meta?.surname ?? null,
        role:
          (existing?.role as "FAMILY" | "THERAPIST" | "EDUCATOR" | "SUPPORT" | "ADMIN" | undefined) ??
          ((meta?.role as "FAMILY" | "THERAPIST" | "EDUCATOR" | "SUPPORT" | undefined) || "FAMILY"),
        relation: meta?.relation ?? null,
      },
      { onConflict: "id" },
    );
    const { error } = await supabase.from("patients").insert({
      first_name: fullName,
      birth_date: birth || null,
      created_by: auth.user.id,
    });
    if (error) {
      setSaving(false);
      toast.error(error.message);
      return;
    }
    // Vincula al creador con su rol de perfil.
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
        .eq("id", auth.user.id)
        .maybeSingle();
      await supabase.from("patient_access").upsert(
        {
          patient_id: created.id,
          user_id: auth.user.id,
          can_read: true,
          can_write: true,
          can_view_analytics: true,
          role: (profile?.role as "FAMILY" | "THERAPIST" | "EDUCATOR" | "SUPPORT") ?? "FAMILY",
        },
        { onConflict: "patient_id,user_id" },
      );
    }
    setSaving(false);
    toast.success("Perfil creado");
    onCreated();
  };

  return (
    <div className="card-note p-5">
      <h1 className="text-2xl">Crea el primer perfil</h1>
      <p className="mt-1 text-[14px] text-ink-soft">
        Indica nombre y apellido para empezar a registrar.
      </p>
      <div className="mt-4 grid gap-3">
        <label className="grid gap-1.5">
          <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
            Nombre
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Mateo"
            className="rounded-2xl bg-cream px-3 py-3 text-[15px] font-semibold outline-none"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
            Apellido
          </span>
          <input
            value={surname}
            onChange={(e) => setSurname(e.target.value)}
            required
            placeholder="García"
            className="rounded-2xl bg-cream px-3 py-3 text-[15px] font-semibold outline-none"
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
            Fecha de nacimiento (opcional)
          </span>
          <SpanishDateInput
            value={birth}
            onChange={setBirth}
            className="rounded-2xl bg-cream px-3 py-3 text-[15px] font-semibold outline-none"
          />
        </label>
        <button
          onClick={save}
          disabled={saving || !name.trim() || !surname.trim()}
          className="rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
        >
          {saving ? "Guardando…" : "Crear perfil"}
        </button>
      </div>
    </div>
  );
}
