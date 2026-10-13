import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  Eye,
  FileDown,
  FileText,
  Grid2x2,
  KeyRound,
  LogOut,
  Moon,
  School,
  ShieldCheck,
  Sun,
  Users,
  X,
} from "lucide-react";


import { ExportDialog } from "@/components/ExportDialog";
import { PatientsDialog } from "@/components/PatientManager";
import { useCanWritePatient, useIsAdmin, useIsGuardian, useProfileIdentity } from "@/hooks/useRole";
import { roleIdentity } from "@/lib/roles";
import { UserAvatar } from "@/components/UserAvatar";
import { useTheme } from "@/hooks/useTheme";
import { useAppMode } from "@/hooks/useAppMode";
import type { Patient } from "@/hooks/usePatientData";
import { supabase } from "@/integrations/supabase/client";
import { useExportTarget } from "@/lib/exportContext";

export function UserMenu({
  email,
  name,
  patients = [],
  selectedId = null,
  currentUserId = null,
  onSelectPatient,
}: {
  email: string;
  name?: string | null;
  patients?: Patient[];
  selectedId?: string | null;
  currentUserId?: string | null;
  onSelectPatient?: ((id: string) => void) | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState(false);
  const { isAdmin, canOpenAdminPanel } = useIsAdmin(currentUserId ?? undefined);
  const { isGuardian } = useIsGuardian(currentUserId ?? undefined);
  const [exporting, setExporting] = useState(false);
  const { theme, toggle } = useTheme();
  const { schoolMode, setMode } = useAppMode();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const target = useExportTarget();
  const selectedPatient = patients.find((p) => p.id === selectedId);
  const { canWrite: canExport } = useCanWritePatient(
    selectedId ?? undefined,
    currentUserId ?? undefined,
    selectedPatient?.created_by,
  );




  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const { role, relation, avatarPath, fullName } = useProfileIdentity(currentUserId ?? undefined);
  const identity = isAdmin ? roleIdentity("ADMIN", null) : roleIdentity(role, relation);
  const RoleIcon = identity.Icon;
  const displayName = fullName ?? name ?? email;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex min-w-0 shrink items-center gap-2 rounded-2xl bg-cream px-2 py-1.5 text-left"
      >
        <UserAvatar
          path={avatarPath}
          name={displayName}
          className="size-7"
          fallback={
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-coral text-coral-ink" title={identity.label}>
              <RoleIcon className="size-4" />
            </span>
          }
        />
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="break-words text-[12px] font-bold">{displayName}</span>
          <span className="break-words text-[11px] text-ink-soft">{identity.label}</span>
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-ink/60 sm:place-items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-note w-full max-w-md p-5"
          >
            <div className="flex items-start gap-2">
              <RoleIcon className="mt-1 size-4 text-coral" />
              <div className="min-w-0 flex-1">
                <p className="break-words font-display text-xl">
                  {fullName ?? name ?? "Tu cuenta"}{" "}
                  <span className="text-[13px] font-bold text-ink-soft">· {identity.label}</span>
                </p>
                <p className="break-words text-[13px] text-ink-soft">{email}</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="grid size-9 shrink-0 place-items-center rounded-2xl bg-cream"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-2">
              <button
                onClick={() => setMode(schoolMode ? "complete" : "school")}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-left text-[14px] font-bold"
              >
                <School className="size-4 text-mint" />
                {schoolMode ? "Salir del modo colegio" : "Entrar en modo colegio"}
              </button>
              <button
                onClick={toggle}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-left text-[14px] font-bold"
              >
                {theme === "dark" ? (
                  <Sun className="size-4 text-butter" />
                ) : (
                  <Moon className="size-4 text-sky" />
                )}
                {theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              </button>

              <Link
                to="/familias"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <Users className="size-4 text-sky" />
                Familias
              </Link>

              <Link
                to="/apoyos"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <Clock className="size-4 text-coral" />
                Secuencias, historias y temporizador
              </Link>

              <Link
                to="/rutinas"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <Clock className="size-4 text-mint" />
                Rutinas diarias
              </Link>

              <Link
                to="/pictogramas"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <Grid2x2 className="size-4 text-butter" />
                Pictogramas del tablero
              </Link>

              <Link
                to="/perfil"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <KeyRound className="size-4 text-coral" />
                Tu perfil y contraseña
              </Link>





              {target && canExport && (
                <button
                  onClick={() => {
                    setOpen(false);
                    setExporting(true);
                  }}
                  className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-left text-[14px] font-bold"
                >
                  <FileDown className="size-4 text-berry" />
                  Exportar
                </button>
              )}

              <button
                onClick={() => {
                  setOpen(false);
                  setPeople(true);
                }}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-left text-[14px] font-bold"
              >
                <Users className="size-4 text-coral" />
                Personas
              </button>


              {!isAdmin && (
                <Link
                  to="/accesos"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
                >
                  <Eye className="size-4 text-mint" />
                  Mis accesos
                </Link>
              )}

              {canOpenAdminPanel && (
                <Link
                  to="/admin"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
                >
                  <ShieldCheck className="size-4 text-mint" />
                  Panel de administración
                </Link>
              )}

              <Link
                to="/eula"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <FileText className="size-4 text-mint" />
                Condiciones de uso (EULA)
              </Link>

              <button
                onClick={signOut}
                className="flex items-center gap-2.5 rounded-2xl border-2 border-berry/40 bg-berry/10 px-3 py-3 text-left text-[14px] font-bold text-berry"
              >
                <LogOut className="size-4" />
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {people && (
        <PatientsDialog
          patients={patients}
          selectedId={selectedId}
          currentUserId={currentUserId}
          canCreate={isGuardian || isAdmin}
          canManage={isGuardian || isAdmin}
          onSelect={(id) => onSelectPatient?.(id)}
          onClose={() => setPeople(false)}
        />
      )}

      {exporting && target && canExport && (
        <ExportDialog
          patientName={target.patientName}
          entries={target.entries}
          onClose={() => setExporting(false)}
        />
      )}

    </>
  );
}
