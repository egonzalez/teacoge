import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { useServerFn } from "@tanstack/react-start";

import { lovable } from "@/integrations/lovable";
import { redeemInvite } from "@/lib/invites.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar · AutoABC Log" },
      {
        name: "description",
        content:
          "Accede a AutoABC Log con email o Google para registrar por voz sueño, comidas, esfínteres y conductas ABC.",
      },
      { property: "og:title", content: "Entrar · AutoABC Log" },
      {
        property: "og:description",
        content: "Inicia sesión para acceder a las vistas Familia, Profesional y Mi día.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [invite, setInvite] = useState("");
  const redeem = useServerFn(redeemInvite);

  useEffect(() => {
    if (loading || !user) return;
    const code = window.sessionStorage.getItem("autoabc-invite");
    if (!code) {
      navigate({ to: "/", replace: true });
      return;
    }
    window.sessionStorage.removeItem("autoabc-invite");
    redeem({ data: { code } })
      .then(() => toast.success("Invitación aceptada: ya tienes acceso"))
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : "No se pudo usar la invitación"),
      )
      .finally(() => navigate({ to: "/", replace: true }));
  }, [loading, user, navigate, redeem]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (invite.trim()) window.sessionStorage.setItem("autoabc-invite", invite.trim());
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: name },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setSent(true);
          toast.success("Revisa tu correo para confirmar la cuenta");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo completar el acceso");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    try {
      await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo entrar con Google");
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-coral font-display text-base font-semibold text-cream">
          AB
        </span>
        <div>
          <h1 className="text-2xl leading-tight">AutoABC Log</h1>
          <p className="text-[13px] text-ink-soft">Bitácora bioconductual por voz</p>
        </div>
      </div>

      <div className="card-note p-5">
        {sent ? (
          <div className="grid gap-3 text-center">
            <Mail className="mx-auto size-8 text-coral" />
            <p className="font-display text-xl">Confirma tu correo</p>
            <p className="text-[14px] text-ink-soft">
              Te enviamos un enlace a {email}. Ábrelo para activar la cuenta y entrar.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={
                    mode === m
                      ? "rounded-xl border-2 border-coral bg-coral py-2.5 text-[13px] font-bold text-cream"
                      : "rounded-xl border-2 border-ink/10 bg-canvas py-2.5 text-[13px] font-bold"
                  }
                >
                  {m === "signin" ? "Entrar" : "Crear cuenta"}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="mt-4 grid gap-3">
              {mode === "signup" && (
                <label className="grid gap-1.5">
                  <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                    Nombre
                  </span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                  />
                </label>
              )}
              <label className="grid gap-1.5">
                <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                  Email
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                  Contraseña
                </span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                  Código de invitación (opcional)
                </span>
                <input
                  value={invite}
                  onChange={(e) => setInvite(e.target.value.toUpperCase())}
                  placeholder="ABCD-EFGH"
                  className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold tracking-wide outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-cream disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {mode === "signin" ? "Entrar" : "Crear cuenta"}
              </button>
            </form>

            <div className="my-4 flex items-center gap-3 text-[12px] font-bold text-ink-soft">
              <span className="h-0.5 flex-1 rounded-full bg-ink/10" />o<span className="h-0.5 flex-1 rounded-full bg-ink/10" />
            </div>

            <button
              onClick={google}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-ink/10 bg-canvas py-3.5 text-[15px] font-bold"
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1A6.2 6.2 0 1 1 16.1 7.4l2.7-2.6A9.9 9.9 0 1 0 22 12c0-.6-.06-1.2-.16-1.8H12Z"
                />
              </svg>
              Continuar con Google
            </button>
          </>
        )}
      </div>
    </main>
  );
}
