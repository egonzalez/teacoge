import { useState } from "react";
import {
  BellRing,
  BookOpen,
  Eye,
  Grid2x2,
  History as HistoryIcon,
  ListOrdered,
  Pencil,
  Pill,
  Timer,
  UserPlus,
  X,
} from "lucide-react";

import { ModalPortal } from "@/components/ModalPortal";
import { PatientAvatar } from "@/components/PatientAvatar";
import { PatientForm } from "@/components/PatientManager";
import { MedicationPlanDialog } from "@/components/MedicationPlan";
import { PatientAccessDialog } from "@/components/PatientAccess";
import { PatientHistoryDialog } from "@/components/PatientHistory";
import { RemindersDialog } from "@/components/Reminders";
import { VisualSupportDialog, type SupportTab } from "@/components/VisualSupports";
import { Button } from "@/components/ui/button";

import type { Patient } from "@/hooks/usePatientData";
import { useProfileIdentity } from "@/hooks/useRole";
import { canEditPatientProfile, isParentProfile } from "@/lib/parentAccess";

export function PatientQuickDialog({
  patient,
  currentUserId,
  canManage,
  canWrite = true,
  schoolMode = false,
  isAdmin = false,
  isFamily = false,
  onSelect,
  onClose,
}: {
  patient: Patient;
  currentUserId: string | null;
  canManage: boolean;
  canWrite?: boolean;
  schoolMode?: boolean;
  isAdmin?: boolean;
  /** Madre/Padre: puede ver la sección de salud. */
  isFamily?: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [meds, setMeds] = useState(false);
  const [history, setHistory] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const [support, setSupport] = useState<SupportTab | null>(null);
  const { role, relation } = useProfileIdentity(currentUserId ?? undefined);
  const parent = isParentProfile(role, relation);
  const canEdit = canEditPatientProfile(role, relation, canWrite);
  const therapist = role === "THERAPIST";
  // Quien creó a la persona y los administradores pueden dar accesos.
  const owner = patient.created_by === currentUserId || isAdmin;

  return (
    <>
      <ModalPortal>
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/70 px-3 py-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-note modal-panel w-full max-w-md p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <PatientAvatar
                  path={patient.photo_path}
                  name={patient.first_name}
                  className="size-12"
                />
                <h2 className="min-w-0 break-words text-xl">{patient.first_name}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2.5 text-[13px] font-bold"
              >
                {canEdit ? <Pencil className="size-3.5" /> : <Eye className="size-3.5" />}
                {canEdit ? "Editar" : "Ver ficha"}
              </button>
              {parent && !schoolMode && (
                <button
                  type="button"
                  onClick={() => setMeds(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2.5 text-[13px] font-bold"
                >
                  <Pill className="size-3.5" />
                  Medicación
                </button>
              )}
              {<button
                type="button"
                onClick={() => setHistory(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2.5 text-[13px] font-bold"
              >
                <HistoryIcon className="size-3.5" />
                Historial
              </button>}
              {!therapist && <button
                type="button"
                onClick={() => setAlerts(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2.5 text-[13px] font-bold"
              >
                <BellRing className="size-3.5" />
                Recordatorios
              </button>}
              {!therapist && ([
                { tab: "PICTOGRAMS", label: "Pictogramas", icon: Grid2x2 },
                { tab: "TIMER", label: "Temporizador", icon: Timer },
                { tab: "SEQUENCE", label: "Secuencias", icon: ListOrdered },
                { tab: "STORY", label: "Historias sociales", icon: BookOpen },
              ] as const).map(({ tab, label, icon: Icon }) => (
                <Button key={tab} variant="ghost" type="button" onClick={() => setSupport(tab)}
                  className="flex h-auto min-w-0 items-center justify-center gap-1.5 whitespace-normal rounded-xl bg-cream px-2 py-2.5 text-[13px] font-bold">
                  <Icon className="size-3.5 shrink-0" />{label}
                </Button>
              ))}
              {canManage && owner ? (
                <button
                  type="button"
                  onClick={() => setSharing(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-cream px-2 py-2.5 text-[13px] font-bold"
                >
                  <UserPlus className="size-3.5" />
                  Accesos
                </button>
              ) : (
                <span className="grid place-items-center rounded-xl bg-cream px-2 py-2.5 text-[12px] font-semibold text-ink-soft">
                  Acceso compartido
                </span>
              )}
            </div>
          </div>
        </div>
      </ModalPortal>

      {editing && (
        <PatientForm
          patient={patient}
          canDelete={false}
          readOnly={!canEdit}
          lockIdentity={!canManage}
          onClose={() => setEditing(false)}
          onSelect={onSelect}
        />
      )}

      {meds && parent && (
        <MedicationPlanDialog
          patientId={patient.id}
          patientName={patient.first_name}
          canManage={canManage}
          onClose={() => setMeds(false)}
        />
      )}

      {history && (
        <PatientHistoryDialog
          patientId={patient.id}
          patientName={patient.first_name}
          canWrite={canWrite}
          isFamily={isFamily}
          onClose={() => setHistory(false)}
        />
      )}

      {alerts && (
        <RemindersDialog
          patientId={patient.id}
          patientName={patient.first_name}
          canManage={canManage}
          onClose={() => setAlerts(false)}
        />
      )}

      {support && (
        <VisualSupportDialog key={`${patient.id}-${support}`} tab={support} patientId={patient.id} patientName={patient.first_name} canWrite={canWrite} onClose={() => setSupport(null)} />
      )}

      {sharing && (
        <PatientAccessDialog
          patientId={patient.id}
          patientName={patient.first_name}
          onClose={() => setSharing(false)}
        />
      )}
    </>
  );
}
