import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MailPlus } from "lucide-react";

import { PageShell } from "@/components/PageShell";
import { InviteForm } from "@/components/InviteForm";
import { InviteList } from "@/components/InviteList";
import { useIsAdmin } from "@/hooks/useRole";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/invitaciones")({
  head: () => ({
    meta: [
      { title: "Invitaciones · ContiGO" },
      {
        name: "description",
        content:
          "Envía invitaciones de acceso con rol y nivel de permiso para cada persona registrada, y comprueba quién ha aceptado.",
      },
      { property: "og:title", content: "Invitaciones · ContiGO" },
      {
        property: "og:description",
        content:
          "Comparte el acceso con terapeutas y docentes, y sigue el estado de cada invitación: pendiente, aceptada o caducada.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InvitesPage,
});

function InvitesPage() {
  return (
    <PageShell>
      {({ userId, patients, loading }) => <Inner userId={userId} patients={patients} loading={loading} />}
    </PageShell>
  );
}

function Inner({
  userId,
  patients,
  loading,
}: {
  userId: string;
  patients: { id: string; first_name: string; created_by: string }[];
  loading: boolean;
}) {
  const { isAdmin } = useIsAdmin(userId);
  const profile = useQuery({
    queryKey: ["profile-role", userId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
      return data?.role ?? null;
    },
  });

  const mine = patients.filter((p) => p.created_by === userId);
  const canInvite = isAdmin || (profile.data === "FAMILY" && mine.length > 0);

  return (
    <>
      <div className="flex items-center gap-2">
        <MailPlus className="size-6 shrink-0 text-coral" />
        <h1 className="flex-1 text-2xl sm:text-3xl">Invitaciones</h1>
      </div>

      {loading && <div className="card-note mt-4 h-32 animate-pulse" />}

      {!loading && canInvite && (
        <section className="card-note mt-4 p-5">
          <p className="font-display text-lg">Enviar una invitación</p>
          <p className="mt-1 text-[13px] text-ink-soft">
            La persona recibirá un enlace con un código de 6 dígitos para entrar con los permisos
            que le des.
          </p>
          <div className="mt-4">
            <InviteForm patients={isAdmin ? patients : mine} />
          </div>
        </section>
      )}

      {!loading && !canInvite && (
        <p className="card-note mt-4 p-5 text-[15px] text-ink-soft">
          Solo quien tiene perfil de madre, padre o tutor/a legal y ha creado la ficha puede enviar
          invitaciones. Aquí puedes consultar las invitaciones existentes.
        </p>
      )}

      <section className="card-note mt-4 p-5">
        <p className="font-display text-lg">Invitaciones enviadas</p>
        <div className="mt-3">
          <InviteList />
        </div>
      </section>
    </>
  );
}
