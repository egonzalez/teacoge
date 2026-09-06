import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { useServerFn } from "@tanstack/react-start";

import { redeemInvite } from "@/lib/invites.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar · ContiGO" },
      {
        name: "description",
        content:
          "Accede a ContiGO con email o código de invitación para registrar por voz descanso, alimentación, esfínteres y conductas ABC.",
      },
      { property: "og:title", content: "Entrar · ContiGO" },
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
  const [surname, setSurname] = useState("");
  const [role, setRole] = useState<"FAMILY" | "THERAPIST" | "EDUCATOR">("FAMILY");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [invite, setInvite] = useState("");
  const redeem = useServerFn(redeemInvite);

  useEffect(() => {
    if (loading || !user) return;
    const meta = user.user_metadata as {
      full_name?: string;
      surname?: string;
      role?: string;
    } | undefined;
    void supabase.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        full_name: meta?.full_name ?? null,
        surname: meta?.surname ?? null,
        role: (meta?.role as "FAMILY" | "THERAPIST" | "EDUCATOR") ?? "FAMILY",
      },
      { onConflict: "id" },
    );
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
            data: { full_name: name, surname, role },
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


  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-5 flex items-center gap-3">
        <img
          src="/logo.png"
          alt="ContiGO"
          width={44}
          height={44}
          className="size-11 rounded-2xl"
        />
        <div>
          <h1 className="text-2xl leading-tight">ContiGO</h1>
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
                      ? "rounded-xl border-2 border-coral bg-coral py-2.5 text-[13px] font-bold text-coral-ink"
                      : "rounded-xl border-2 border-ink/10 bg-canvas py-2.5 text-[13px] font-bold"
                  }
                >
                  {m === "signin" ? "Entrar" : "Crear cuenta"}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="mt-4 grid gap-3">
              {mode === "signup" && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="grid gap-1.5">
                    <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                      Nombre
                    </span>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="given-name"
                      className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                      Apellido
                    </span>
                    <input
                      required
                      value={surname}
                      onChange={(e) => setSurname(e.target.value)}
                      autoComplete="family-name"
                      className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                    />
                  </label>
                </div>
              )}
              {mode === "signup" && (
                <label className="grid gap-1.5">
                  <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                    Perfil
                  </span>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as typeof role)}
                    className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                  >
                    <option value="FAMILY">Madre, Padre/Tutor/a legal</option>
                    <option value="THERAPIST">Terapeuta</option>
                    <option value="EDUCATOR">Docente</option>
                  </select>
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
                className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {mode === "signin" ? "Entrar" : "Crear cuenta"}
              </button>
            </form>

          </>
        )}
      </div>
    </main>
  );
}
