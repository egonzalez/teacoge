import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { ChangePasswordDialog } from "@/components/AccountMenu";
import { PageShell } from "@/components/PageShell";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useRole";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/perfil")({
  head: () => ({
    meta: [
      { title: "Tu perfil · ContiGO" },
      {
        name: "description",
        content:
          "Cambia tu nombre y tu contraseña en ContiGO. La contraseña necesita 8 caracteres con mayúsculas, minúsculas y números.",
      },
      { property: "og:title", content: "Tu perfil · ContiGO" },
      {
        property: "og:description",
        content: "Gestiona tu nombre, tu correo y tu contraseña de acceso a ContiGO.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin(user?.id);
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [saving, setSaving] = useState(false);
  const [pwd, setPwd] = useState(false);

  useEffect(() => {
    const meta = user?.user_metadata as { full_name?: string; surname?: string } | undefined;
    if (meta?.full_name) setName(meta.full_name);
    if (meta?.surname) setSurname(meta.surname);
  }, [user]);

  const save = async () => {
    if (!name.trim() || !user) return;
    setSaving(true);
    const { error } = await supabase.auth.updateUser({
      data: { full_name: name.trim(), surname: surname.trim() },
    });
    if (!error) {
      await supabase
        .from("profiles")
        .update({ full_name: name.trim(), surname: surname.trim() || null })
        .eq("id", user.id);
    }
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Perfil actualizado");
  };

  return (
    <PageShell>
      {() => (
        <>
          <h1 className="text-2xl sm:text-3xl">Tu perfil</h1>

          {isAdmin && (
            <p className="mt-3 flex items-center gap-2 rounded-xl border-2 border-mint/40 bg-mint/10 p-3 text-[13px] font-bold text-mint">
              <ShieldCheck className="size-4 shrink-0" />
              Tienes permisos de administrador.
            </p>
          )}

          <div className="card-note mt-4 grid gap-3 p-4">
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Nombre
                </span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre"
                  className="rounded-xl border-2 border-ink/10 bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  Apellido
                </span>
                <input
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  placeholder="Tu apellido"
                  className="rounded-xl border-2 border-ink/10 bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              </label>
            </div>

            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Correo
              </span>
              <input
                value={user?.email ?? ""}
                readOnly
                className="rounded-xl border-2 border-ink/10 bg-cream px-3 py-2.5 text-[15px] font-semibold text-ink-soft outline-none"
              />
            </label>

            <button
              onClick={save}
              disabled={saving || !name.trim()}
              className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              Guardar cambios
            </button>

            <button
              onClick={() => setPwd(true)}
              className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-left text-[14px] font-bold"
            >
              <KeyRound className="size-4 text-coral" />
              Cambiar contraseña
            </button>
          </div>

          {pwd && <ChangePasswordDialog onClose={() => setPwd(false)} />}
        </>
      )}
    </PageShell>
  );
}
