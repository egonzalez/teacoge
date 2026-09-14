import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileDown, FileSpreadsheet, FileText, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { AdminUserDialog } from "@/components/AdminUserDialog";
import { PageShell } from "@/components/PageShell";
import { AdminPatientDialog } from "@/components/AdminPatientDialog";
import { PatientAccessDialog } from "@/components/PatientAccess";
import { useAuth } from "@/hooks/useAuth";
import { listAllUsersAndPatients } from "@/lib/admin.functions";


export const Route = createFileRoute("/admin")({
  ssr: false,
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Panel de administración · TEAcoge" },
      {
        name: "description",
        content:
          "Panel de administración de TEAcoge: consulta todas las cuentas y todas las personas registradas y expórtalas a Excel.",
      },
      { property: "og:title", content: "Panel de administración · TEAcoge" },
      {
        property: "og:description",
        content: "Todas las cuentas y personas de TEAcoge en una sola pantalla, exportables a Excel.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const load = useServerFn(listAllUsersAndPatients);
  const all = useQuery({
    queryKey: ["admin-all", user?.id ?? null],
    queryFn: () => load({}),
    enabled: Boolean(user),
  });
  const [editUser, setEditUser] = useState<string | null>(null);
  const [accessPatient, setAccessPatient] = useState<{ id: string; name: string } | null>(null);
  const [editPatient, setEditPatient] = useState<{
    id: string;
    name: string;
    birthDate: string | null;
    ownerName: string;
  } | null>(null);
  const [userQuery, setUserQuery] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<"excel" | "pdf">("excel");
  const [patientQuery, setPatientQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedPatient, setSelectedPatient] = useState("");

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const filteredUsers = (all.data?.users ?? []).filter((u) =>
    norm(`${u.name} ${u.email ?? ""}`).includes(norm(userQuery)),
  );
  const filteredPatients = (all.data?.patients ?? []).filter((p) =>
    norm(p.name).includes(norm(patientQuery)),
  );
  const selectedUserData = (all.data?.users ?? []).find((u) => u.id === selectedUser) ?? null;
  const selectedPatientData =
    (all.data?.patients ?? []).find((p) => p.id === selectedPatient) ?? null;


  const rows = () => {
    if (!all.data) return { users: [], patients: [] };
    return {
      users: all.data.users.map((u) => ({
        Nombre: u.name,
        Correo: u.email ?? "",
        Perfil: u.role,
        Estado: u.isActive ? "Activo" : u.pendingInvite ? "Pendiente de activación" : "Inactivo",
        "Personas asignadas": u.patients.join(", "),
        Alta: new Date(u.createdAt).toLocaleDateString("es-ES"),
      })),
      patients: all.data.patients.map((p) => ({
        Persona: p.name,
        "Fecha de nacimiento": p.birthDate
          ? new Date(`${p.birthDate}T12:00:00`).toLocaleDateString("es-ES")
          : "",
        "Creada por": p.ownerName,
        Accesos: p.restricted ? "" : p.people.join(", "),
        Alta: p.restricted ? "" : new Date(p.createdAt).toLocaleDateString("es-ES"),
      })),
    };
  };

  const saveBlob = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const exportPdf = async () => {
    if (!all.data) return;
    try {
      const { users, patients } = rows();
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const margin = 40;
      const width = doc.internal.pageSize.getWidth() - margin * 2;
      let y = margin;
      const line = (text: string, size: number, bold = false) => {
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(size);
        for (const part of doc.splitTextToSize(text, width) as string[]) {
          if (y > doc.internal.pageSize.getHeight() - margin) {
            doc.addPage();
            y = margin;
          }
          doc.text(part, margin, y);
          y += size + 4;
        }
      };
      line("TEAcoge · Administración", 18, true);
      line(`Informe generado el ${new Date().toLocaleDateString("es-ES")}`, 10);
      y += 8;
      for (const [title, list] of [
        ["Usuarios", users],
        ["Personas", patients],
      ] as const) {
        y += 6;
        line(`${title} (${list.length})`, 14, true);
        for (const row of list) {
          const text = Object.entries(row)
            .filter(([, v]) => v !== "")
            .map(([k, v]) => `${k}: ${v}`)
            .join(" · ");
          line(`• ${text}`, 10);
        }
        y += 4;
      }
      saveBlob(doc.output("blob") as Blob, `TEAcoge-admin-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF descargado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo exportar");
    }
  };

  const exportExcel = async () => {
    if (!all.data) return;
    try {
      const { users, patients } = rows();
      const XLSX = await import("xlsx");
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(users), "Usuarios");
      XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(patients), "Personas");


      const data = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
      saveBlob(
        new Blob([data], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `TEAcoge-admin-${new Date().toISOString().slice(0, 10)}.xlsx`,
      );

      toast.success("Excel descargado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo exportar");
    }
  };

  return (
    <PageShell>
      {() => (
        <>
          <div className="flex items-center justify-between gap-3">
            <h1 className="min-w-0 flex-1 text-xl sm:text-2xl md:text-3xl">Administración</h1>
            <button
              type="button"
              onClick={() => navigate({ to: "/" })}
              aria-label="Cerrar"
              className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
            >
              <X className="size-4" />
            </button>
          </div>


          <p className="mt-3 flex items-center gap-2 rounded-2xl border-2 border-mint/40 bg-mint/10 p-3 text-[13px] font-bold text-mint">
            <ShieldCheck className="size-4 shrink-0" />
            {all.data?.scope === "LIMITED"
              ? "De las personas que no has creado puedes ver y editar el nombre, los apellidos y la fecha de nacimiento."
              : "Ves todas las cuentas y todas las personas, aunque no te las hayan asignado."}
          </p>


          {(authLoading || all.isLoading) && <div className="card-note mt-4 h-40 animate-pulse" />}

          {all.error && (
            <p className="card-note mt-4 p-5 text-[15px] font-bold text-berry">
              {all.error instanceof Error ? all.error.message : "No se pudo cargar la información"}
            </p>
          )}

          {all.data && (
            <>
              <section className="card-note mt-4 p-3.5">
                <div className="flex items-center gap-2.5">
                  <h2 className="min-w-0 flex-1 text-[17px] font-extrabold">Usuarios</h2>
                  <span className="rounded-full bg-coral/15 px-2.5 py-0.5 text-[13px] font-bold text-coral">
                    {all.data.users.length}
                  </span>
                </div>
                <input
                  value={userQuery}
                  onChange={(e) => {
                    setUserQuery(e.target.value);
                    setSelectedUser("");
                  }}
                  placeholder="Buscar usuario por nombre o correo"
                  aria-label="Buscar usuario"
                  className="mt-3 w-full rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
                <div className="mt-2 flex items-stretch gap-2">
                  <select
                    value={selectedUser}
                    onChange={(e) => setSelectedUser(e.target.value)}
                    aria-label="Elegir usuario"
                    className="min-w-0 flex-1 rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                  >
                    <option value="">Elige un usuario…</option>
                    {filteredUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                        {u.email ? ` · ${u.email}` : ""}
                        {!u.isActive ? (u.pendingInvite ? " · PENDIENTE" : " · INACTIVO") : ""}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedUser}
                    onClick={() => selectedUser && setEditUser(selectedUser)}
                    className="shrink-0 rounded-2xl bg-coral px-4 py-2.5 text-[14px] font-bold text-coral-ink disabled:opacity-60"
                  >
                    Ver / editar
                  </button>
                </div>
                {selectedUserData && (
                  <div className="mt-2 rounded-2xl bg-canvas p-2.5 text-[13px] text-ink-soft">
                    <p className="font-bold text-ink">
                      {selectedUserData.isAdmin ? "Administrador" : selectedUserData.role}
                    </p>
                    <p className={`mt-1 font-bold ${selectedUserData.isActive ? "text-mint" : "text-berry"}`}>
                      {selectedUserData.isActive
                        ? "Activo"
                        : selectedUserData.pendingInvite
                          ? "Inactivo · invitación pendiente"
                          : "Inactivo"}
                    </p>
                    <p className="mt-1">
                      {selectedUserData.patients.length
                        ? `Personas: ${selectedUserData.patients.join(" · ")}`
                        : "Sin personas asignadas"}
                    </p>
                  </div>
                )}
              </section>

              <section className="card-note mt-4 p-3.5">
                <div className="flex items-center gap-2.5">
                  <h2 className="min-w-0 flex-1 text-[17px] font-extrabold">Personas</h2>
                  <span className="rounded-full bg-coral/15 px-2.5 py-0.5 text-[13px] font-bold text-coral">
                    {all.data.patients.length}
                  </span>
                </div>
                <input
                  value={patientQuery}
                  onChange={(e) => {
                    setPatientQuery(e.target.value);
                    setSelectedPatient("");
                  }}
                  placeholder="Buscar persona por nombre y apellidos"
                  aria-label="Buscar persona"
                  className="mt-3 w-full rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
                <div className="mt-2 flex items-stretch gap-2">
                  <select
                    value={selectedPatient}
                    onChange={(e) => setSelectedPatient(e.target.value)}
                    aria-label="Elegir persona"
                    className="min-w-0 flex-1 rounded-2xl bg-canvas px-3 py-2.5 text-[15px] font-semibold outline-none"
                  >
                    <option value="">Elige una persona…</option>
                    {filteredPatients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedPatientData}
                    onClick={() => {
                      if (!selectedPatientData) return;
                      if (selectedPatientData.restricted) {
                        setEditPatient({
                          id: selectedPatientData.id,
                          name: selectedPatientData.name,
                          birthDate: selectedPatientData.birthDate,
                          ownerName: selectedPatientData.ownerName,
                        });
                      } else {
                        setAccessPatient({ id: selectedPatientData.id, name: selectedPatientData.name });
                      }
                    }}
                    className="shrink-0 rounded-2xl bg-coral px-4 py-2.5 text-[14px] font-bold text-coral-ink disabled:opacity-60"
                  >
                    Ver / editar
                  </button>
                </div>
                {selectedPatientData && (
                  <div className="mt-2 rounded-2xl bg-canvas p-2.5 text-[13px] text-ink-soft">
                    {selectedPatientData.birthDate && (
                      <p>
                        {`Nacimiento: ${new Date(`${selectedPatientData.birthDate}T12:00:00`).toLocaleDateString("es-ES")}`}
                      </p>
                    )}
                    <p className="mt-1">Creada por {selectedPatientData.ownerName}</p>
                    {!selectedPatientData.restricted && (
                      <p className="mt-1">
                        {selectedPatientData.people.length
                          ? `Usuarios con acceso: ${selectedPatientData.people.join(" · ")}`
                          : "Sin accesos"}
                      </p>
                    )}
                  </div>
                )}
              </section>

              <div className="mt-4">
                <button
                  onClick={() => setExportOpen(true)}
                  disabled={!all.data}
                  className="flex items-center gap-2 rounded-2xl bg-coral px-4 py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
                >
                  <FileDown className="size-5" />
                  Exportar
                </button>
              </div>
            </>
          )}


          {exportOpen && (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
              onClick={() => setExportOpen(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Exportar registros"
                className="w-full max-w-sm rounded-2xl bg-canvas p-5 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileDown className="size-5 text-coral" />
                    <h2 className="text-[17px] font-extrabold text-ink">Exportar registros</h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar"
                    onClick={() => setExportOpen(false)}
                    className="flex size-9 items-center justify-center rounded-full bg-canvas-deep text-ink-soft"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <p className="mt-2 text-[13px] text-ink-soft">Usuarios y personas</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportFormat("excel")}
                    aria-pressed={exportFormat === "excel"}
                    className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-[15px] font-bold ${
                      exportFormat === "excel"
                        ? "border-coral bg-coral/15 text-ink"
                        : "border-transparent bg-canvas-deep text-ink-soft"
                    }`}
                  >
                    <FileSpreadsheet className="size-5" />
                    Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat("pdf")}
                    aria-pressed={exportFormat === "pdf"}
                    className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-[15px] font-bold ${
                      exportFormat === "pdf"
                        ? "border-coral bg-coral/15 text-ink"
                        : "border-transparent bg-canvas-deep text-ink-soft"
                    }`}
                  >
                    <FileText className="size-5" />
                    PDF
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    if (exportFormat === "excel") exportExcel();
                    else exportPdf();
                  }}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-coral px-4 py-3.5 text-[15px] font-bold text-coral-ink"
                >
                  <FileDown className="size-5" />
                  Descargar
                </button>
              </div>
            </div>
          )}

          {editUser && <AdminUserDialog userId={editUser} onClose={() => setEditUser(null)} />}
          {editPatient && (
            <AdminPatientDialog
              patientId={editPatient.id}
              fullName={editPatient.name}
              birthDate={editPatient.birthDate}
              ownerName={editPatient.ownerName}
              onClose={() => setEditPatient(null)}
            />
          )}
          {accessPatient && (
            <PatientAccessDialog
              patientId={accessPatient.id}
              patientName={accessPatient.name}
              onClose={() => setAccessPatient(null)}
            />
          )}

        </>
      )}
    </PageShell>
  );
}
