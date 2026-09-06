import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  FileDown,
  FileText,
  History as HistoryIcon,
  KeyRound,
  LogOut,
  MailPlus,
  Moon,
  Sun,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";


import { ExportDialog } from "@/components/ExportDialog";
import { PatientsDialog } from "@/components/PatientManager";
import { ShareAccess } from "@/components/ShareAccess";
import { useTheme } from "@/hooks/useTheme";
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
  const [share, setShare] = useState(false);
  const [people, setPeople] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const target = useExportTarget();




  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const initials = (name ?? email).trim().slice(0, 1).toUpperCase();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex min-w-0 shrink items-center gap-2 rounded-xl border-2 border-ink/10 bg-cream px-2 py-1.5 text-left"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-coral font-display text-[13px] font-semibold text-coral-ink">
          {initials}
        </span>
        <span className="hidden min-w-0 flex-col leading-tight sm:flex">
          <span className="truncate text-[12px] font-bold">{name ?? email}</span>
          {name && <span className="truncate text-[11px] text-ink-soft">{email}</span>}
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
              <User className="mt-1 size-4 text-coral" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-xl">{name ?? "Tu cuenta"}</p>
                <p className="truncate text-[13px] text-ink-soft">{email}</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink/10 bg-cream"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-2">
              <button
                onClick={toggle}
                className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-left text-[14px] font-bold"
              >
                {theme === "dark" ? (
                  <Sun className="size-4 text-butter" />
                ) : (
                  <Moon className="size-4 text-sky" />
                )}
                {theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
              </button>

              <Link
                to="/perfil"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <KeyRound className="size-4 text-coral" />
                Tu perfil y contraseña
              </Link>

              <Link
                to="/pacientes"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <Users className="size-4 text-coral" />
                Personas
              </Link>

              <Link
                to="/invitaciones"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <MailPlus className="size-4 text-sky" />
                Invitaciones
              </Link>

              <Link
                to="/historial"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <HistoryIcon className="size-4 text-sky" />
                Historial
              </Link>


              {target && (
                <button
                  onClick={() => {
                    setOpen(false);
                    setExporting(true);
                  }}
                  className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-left text-[14px] font-bold"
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
                className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-left text-[14px] font-bold"
              >
                <Users className="size-4 text-coral" />
                Personas a registrar
              </button>


              {patients.length > 0 && (
                <button
                  onClick={() => {
                    setOpen(false);
                    setShare(true);
                  }}
                  className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-left text-[14px] font-bold"
                >
                  <UserPlus className="size-4 text-sky" />
                  Compartir acceso
                </button>
              )}

              <Link
                to="/eula"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[14px] font-bold"
              >
                <FileText className="size-4 text-mint" />
                Condiciones de uso (EULA)
              </Link>

              <button
                onClick={signOut}
                className="flex items-center gap-2.5 rounded-xl border-2 border-berry/40 bg-berry/10 px-3 py-3 text-left text-[14px] font-bold text-berry"
              >
                <LogOut className="size-4" />
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {share && <ShareAccess patients={patients} onClose={() => setShare(false)} />}
      {people && (
        <PatientsDialog
          patients={patients}
          selectedId={selectedId}
          currentUserId={currentUserId}
          onSelect={(id) => onSelectPatient?.(id)}
          onClose={() => setPeople(false)}
        />
      )}

      {exporting && target && (
        <ExportDialog
          patientName={target.patientName}
          entries={target.entries}
          onClose={() => setExporting(false)}
        />
      )}

    </>
  );
}
