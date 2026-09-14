import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, Pencil, X } from "lucide-react";

import { PageShell } from "@/components/PageShell";
import { listMyAccess } from "@/lib/access.functions";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/accesos")({
  staticData: { sitemap: false },
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mis accesos · TEAcoge" },
      {
        name: "description",
        content:
          "Consulta en TEAcoge a qué personas tienes acceso y si puedes solo verlas o también registrar.",
      },
      { property: "og:title", content: "Mis accesos · TEAcoge" },
      {
        property: "og:description",
        content: "Personas asignadas y nivel de permiso de tu cuenta en TEAcoge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccessPage,
});

function AccessPage() {
  const load = useServerFn(listMyAccess);
  const { user, loading } = useAuth();
  const access = useQuery({
    queryKey: ["my-access"],
    enabled: Boolean(user),
    queryFn: () => load({}),
  });

  return (
    <PageShell>
      {() => (
        <>
          <div className="flex items-start gap-2">
            <h1 className="min-w-0 flex-1 text-2xl sm:text-3xl">Mis accesos</h1>
            <Link
              to="/"
              aria-label="Cerrar"
              className="grid size-9 shrink-0 place-items-center rounded-2xl bg-canvas"
            >
              <X className="size-4" />
            </Link>
          </div>
          <p className="mt-2 text-[14px] text-ink-soft">
            Personas a las que tienes acceso y qué puedes hacer con cada una.
          </p>

          {(loading || access.isLoading) && (
            <div className="card-note mt-4 h-32 animate-pulse" />
          )}
          {access.error && (
            <p className="card-note mt-4 p-5 text-[15px] font-bold text-berry">
              No se pudieron cargar tus accesos.
            </p>
          )}
          {access.data?.length === 0 && (
            <p className="card-note mt-4 p-5 text-[15px] text-ink-soft">
              Todavía no tienes personas asignadas.
            </p>
          )}
          <div className="mt-4 grid gap-2">
            {(access.data ?? []).map((a) => (
              <div key={a.patientId} className="card-note flex items-center gap-2.5 p-3.5">
                {a.canWrite ? (
                  <Pencil className="size-4 shrink-0 text-coral" />
                ) : (
                  <Eye className="size-4 shrink-0 text-sky" />
                )}
                <p className="min-w-0 flex-1 break-words text-[15px] font-bold">{a.name}</p>
                <span className="shrink-0 text-[12px] font-bold text-ink-soft">
                  {a.isOwner ? "Tú la creaste" : a.canWrite ? "Ver y editar" : "Solo ver"}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </PageShell>
  );
}
