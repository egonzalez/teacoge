import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, FileDown, ShieldCheck } from "lucide-react";
import { useState } from "react";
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


  const exportExcel = async () => {
    if (!all.data) return;
    try {
      const XLSX = await import("xlsx");
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.json_to_sheet(
          all.data.users.map((u) => ({
            Nombre: u.name,
            Correo: u.email ?? "",
            Perfil: u.role,
            "Personas asignadas": u.patients.join(", "),
            Alta: new Date(u.createdAt).toLocaleDateString("es-ES"),
          })),
        ),
        "Usuarios",
      );
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.json_to_sheet(
          all.data.patients.map((p) => ({
            Persona: p.name,
            "Fecha de nacimiento": p.birthDate
              ? new Date(`${p.birthDate}T12:00:00`).toLocaleDateString("es-ES")
              : "",
            "Creada por": p.ownerName,
            Accesos: p.restricted ? "" : p.people.join(", "),
            Alta: p.restricted ? "" : new Date(p.createdAt).toLocaleDateString("es-ES"),
          })),
        ),
        "Personas",
      );

      const data = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
      const blob = new Blob([data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TEAcoge-admin-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast.success("Excel descargado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo exportar");
    }
  };

  return (
    <PageShell>
      {() => (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="flex-1 whitespace-nowrap text-xl sm:text-2xl md:text-3xl">Administración</h1>
            <Link
              to="/accesos"
              className="flex items-center gap-2 rounded-2xl bg-cream px-4 py-3 text-[15px] font-bold"
            >
              <Eye className="size-5 text-mint" />
              Mis accesos
            </Link>
            <button
              onClick={exportExcel}
              disabled={!all.data}
              className="flex items-center gap-2 rounded-2xl bg-coral px-4 py-3 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              <FileDown className="size-5" />
              Exportar Excel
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
                <div className="mt-3 grid gap-2">
                  {all.data.users.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setEditUser(u.id)}
                      className="rounded-2xl bg-canvas p-2.5 text-left"
                    >
                      <p className="text-[15px] font-bold">{u.name}</p>
                      <p className="break-words text-[13px] text-ink-soft">
                         {u.email ?? "sin correo"} · {u.isAdmin ? "Administrador" : u.role}
                      </p>
                      <p className="mt-1 text-[13px] text-ink-soft">
                        {u.patients.length ? u.patients.join(" · ") : "Sin personas asignadas"}
                      </p>
                    </button>
                  ))}
                </div>
              </section>

              <section className="card-note mt-4 p-3.5">
                <div className="flex items-center gap-2.5">
                  <h2 className="min-w-0 flex-1 text-[17px] font-extrabold">Personas</h2>
                  <span className="rounded-full bg-coral/15 px-2.5 py-0.5 text-[13px] font-bold text-coral">
                    {all.data.patients.length}
                  </span>
                </div>
                <div className="mt-3 grid gap-2">
                  {all.data.patients.map((p) =>
                    p.restricted ? (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setEditPatient({
                            id: p.id,
                            name: p.name,
                            birthDate: p.birthDate,
                            ownerName: p.ownerName,
                          })
                        }
                        className="rounded-2xl bg-canvas p-2.5 text-left"
                      >
                        <p className="text-[15px] font-bold">{p.name}</p>
                        <p className="text-[13px] text-ink-soft">
                          {p.birthDate
                            ? `Nacimiento: ${new Date(`${p.birthDate}T12:00:00`).toLocaleDateString("es-ES")}`
                            : "Sin fecha de nacimiento"}
                        </p>
                        <p className="mt-1 text-[13px] text-ink-soft">Creada por {p.ownerName}</p>
                      </button>
                    ) : (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setAccessPatient({ id: p.id, name: p.name })}
                        className="rounded-2xl bg-canvas p-2.5 text-left"
                      >
                        <p className="text-[15px] font-bold">{p.name}</p>
                        <p className="text-[13px] text-ink-soft">Creada por {p.ownerName}</p>
                        <p className="mt-1 text-[13px] text-ink-soft">
                          {p.people.length ? p.people.join(" · ") : "Sin accesos"}
                        </p>
                      </button>
                    ),
                  )}

                </div>

              </section>
            </>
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
