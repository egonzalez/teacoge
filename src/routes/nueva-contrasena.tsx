import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { authErrorText } from "@/lib/authErrors";

export const Route = createFileRoute("/nueva-contrasena")({
  staticData: { sitemap: false },
  ssr: false,
  head: () => ({
    meta: [
      { title: "Nueva contraseña · TEAcoge" },
      {
        name: "description",
        content: "Crea una contraseña nueva para entrar en TEAcoge desde el enlace que te enviamos por correo.",
      },
      { property: "og:title", content: "Nueva contraseña · TEAcoge" },
      {
        property: "og:description",
        content: "Crea una contraseña nueva para tu cuenta de TEAcoge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewPasswordPage,
});

function NewPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("theme-light");
    root.style.colorScheme = "light";
    return () => {
      root.classList.remove("theme-light");
      root.style.colorScheme = "dark";
    };
  }, []);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== repeat) {
      toast.error("Las dos contraseñas no coinciden");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Contraseña actualizada");
      navigate({ to: "/", replace: true });
    } catch (err) {
      toast.error(authErrorText(err, "No se pudo cambiar la contraseña"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-5 flex items-center gap-3">
        <img src="/logo.png" alt="TEAcoge" width={48} height={48} className="size-12 shrink-0 rounded-2xl object-contain" />
        <div>
          <h1 className="text-2xl leading-tight">Nueva contraseña</h1>
          <p className="text-[13px] text-ink-soft">Escribe la contraseña con la que quieres entrar.</p>
        </div>
      </div>

      <div className="card-note p-5">
        {!ready ? (
          <p className="text-[14px] text-ink-soft">
            Abre esta pantalla desde el enlace que te enviamos por correo. Si ha caducado, pide otro
            desde “He olvidado mi contraseña”.
          </p>
        ) : (
          <form onSubmit={submit} className="grid gap-3">
            <label className="grid gap-1.5">
              <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                Contraseña nueva
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                Repite la contraseña
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
                autoComplete="new-password"
                className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              Guardar contraseña
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
