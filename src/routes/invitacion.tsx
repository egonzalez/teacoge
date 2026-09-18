import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, KeyRound, Loader2, Mail, Pencil } from "lucide-react";
import { toast } from "sonner";

import { useQuery } from "@tanstack/react-query";

import { activateInvite, claimMyInvites, peekInvite, redeemInvite } from "@/lib/invites.functions";
import { listMyAccess } from "@/lib/access.functions";
import { supabase } from "@/integrations/supabase/client";
import { authErrorText } from "@/lib/authErrors";
import { useAuth } from "@/hooks/useAuth";

type Search = { code?: string | undefined };

export const Route = createFileRoute("/invitacion")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): Search => ({
    code: typeof search["code"] === "string" ? search["code"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Invitación de acceso · TEAcoge" },
      {
        name: "description",
        content:
          "Acepta tu invitación de TEAcoge: crea tu contraseña y consulta los permisos que te han dado sobre cada persona.",
      },
      { property: "og:title", content: "Invitación de acceso · TEAcoge" },
      {
        property: "og:description",
        content: "Crea tu contraseña y empieza a registrar por voz en TEAcoge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InvitePage,
});

function InvitePage() {
  const navigate = useNavigate();
  const { code } = Route.useSearch();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [step, setStep] = useState<"idle" | "redeeming" | "ready">("idle");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordDone, setPasswordDone] = useState(false);
  const [activationCode, setActivationCode] = useState<string | null>(null);
  const redeem = useServerFn(redeemInvite);
  const activate = useServerFn(activateInvite);
  const claim = useServerFn(claimMyInvites);
  const peek = useServerFn(peekInvite);
  const myAccess = useServerFn(listMyAccess);

  const details = useQuery({
    queryKey: ["invite-peek", code],
    enabled: Boolean(code) && !user,
    queryFn: () => peek({ data: { code: code! } }),
  });

  const access = useQuery({
    queryKey: ["my-access"],
    enabled: step === "ready",
    queryFn: () => myAccess({}),
  });

  useEffect(() => {
    if (loading || !user || step !== "idle") return;
    setStep("redeeming");
    const stored = code ?? window.sessionStorage.getItem("autoabc-invite");
    setActivationCode(stored);
    const metadata = user.user_metadata as
      | { full_name?: string; surname?: string; role?: string }
      | undefined;
    void (async () => {
      const { data: existing } = await supabase
        .from("profiles")
        .select("full_name, surname, role")
        .eq("id", user.id)
        .maybeSingle();
      await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email ?? null,
          full_name: existing?.full_name || metadata?.full_name?.trim() || null,
          surname: existing?.surname || metadata?.surname?.trim() || null,
          role:
            existing?.role ??
            ((metadata?.role as "FAMILY" | "THERAPIST" | "EDUCATOR" | "SUPPORT") ?? "THERAPIST"),
        },
        { onConflict: "id" },
      );
      // Aplica ya las invitaciones pendientes de este correo.
      await claim({}).catch(() => undefined);
      setStep("ready");
    })().catch((err: unknown) => {
      toast.error(authErrorText(err, "No se pudo preparar la activación"));
      setStep("ready");
    });
  }, [loading, user, code, redeem, step]);

  const alreadyHasPassword = Boolean(
    (user?.user_metadata as { password_set?: boolean } | undefined)?.password_set,
  );

  // La cuenta no existe hasta este momento: se crea con el perfil y los
  // permisos guardados en la invitación y se entra directamente.
  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== password2) {
      toast.error("Las contraseñas no coinciden");
      return;
    }
    if (!code) return;
    setBusy(true);
    try {
      const res = await activate({ data: { code, password } });
      const { error } = await supabase.auth.signInWithPassword({ email: res.email, password });
      if (error) throw error;
      setPassword("");
      setPassword2("");
      toast.success("Cuenta creada: ya tienes tus personas asignadas");
      navigate({ to: "/", replace: true });
    } catch (err) {
      toast.error(authErrorText(err, "No se pudo crear la cuenta"));
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== password2) {
      toast.error("Las contraseñas no coinciden");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password,
        data: { password_set: true },
      });
      if (error) throw error;

      // Asigna las personas de la invitación. Si el enlace traía código se usa,
      // y en cualquier caso se aplican todas las invitaciones de este correo.
      if (activationCode) {
        await redeem({ data: { code: activationCode } }).catch(() => undefined);
      }
      await claim({});

      window.sessionStorage.removeItem("autoabc-invite");
      setPassword("");
      setPassword2("");
      setPasswordDone(true);
      void access.refetch();
      toast.success("Cuenta activada: ya puedes entrar con tu correo y contraseña");
    } catch (err) {
      await supabase.auth.updateUser({ data: { password_set: false } }).catch(() => undefined);
      toast.error(authErrorText(err, "No se pudo activar la cuenta"));
    } finally {
      setBusy(false);
    }
  };

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    if (code) window.sessionStorage.setItem("autoabc-invite", code);
    const redirect = `${window.location.origin}/invitacion${code ? `?code=${encodeURIComponent(code)}` : ""}`;
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirect },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-5 flex items-center gap-3">
        <img src="/logo.png" alt="TEAcoge" width={48} height={48} className="size-12 shrink-0 rounded-2xl object-contain" />
        <div>
          <h1 className="text-2xl leading-tight">Activa tu invitación de TEAcoge</h1>
          <p className="text-[13px] text-ink-soft">Te han invitado a registrar</p>
        </div>
      </div>

      <div className="card-note p-5">
        {loading || (user && step !== "ready") ? (
          <div className="grid place-items-center gap-3 py-6 text-center">
            <Loader2 className="size-6 animate-spin text-coral" />
            <p className="text-[14px] text-ink-soft">Comprobando tu invitación…</p>
          </div>
        ) : user ? (
          <div className="grid gap-4">
            {!alreadyHasPassword && !passwordDone ? (
              <form onSubmit={savePassword} className="grid gap-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="size-5 text-coral" />
                  <p className="font-display text-xl">Crea tu contraseña</p>
                </div>
                <p className="text-[14px] text-ink-soft">
                  Elige una contraseña para entrar a partir de ahora con {user.email}.
                </p>
                <div className="flex items-center gap-2 rounded-2xl bg-canvas px-3">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Mínimo 6 caracteres"
                    className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-semibold outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar contraseñas" : "Ver contraseñas"}
                    className="shrink-0 text-ink-soft"
                  >
                    {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password2}
                  onChange={(e) => setPassword2(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Repite la contraseña"
                  className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                />
                {password2.length > 0 && password !== password2 && (
                  <p className="text-[13px] font-semibold text-coral">
                    Las contraseñas no coinciden
                  </p>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
                >
                  {busy && <Loader2 className="size-4 animate-spin" />}
                  Guardar contraseña
                </button>
              </form>
            ) : (
              <div className="grid gap-1">
                <p className="font-display text-xl">Ya tienes acceso</p>
                <p className="text-[14px] text-ink-soft">Estos son tus permisos:</p>
              </div>
            )}

            <div className="grid gap-2">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Personas a las que tienes acceso
              </span>
              {access.isLoading && <div className="h-16 animate-pulse rounded-2xl bg-cream" />}
              {access.data?.length === 0 && (
                <p className="text-[14px] text-ink-soft">
                  Todavía no tienes ninguna persona asignada. Pide a la familia que te dé acceso.
                </p>
              )}
              {(access.data ?? []).map((a) => (
                <div key={a.patientId} className="flex items-center gap-2 rounded-2xl bg-canvas p-2.5">
                  {a.canWrite ? (
                    <Pencil className="size-4 shrink-0 text-coral" />
                  ) : (
                    <Eye className="size-4 shrink-0 text-sky" />
                  )}
                  <p className="min-w-0 flex-1 break-words text-[15px] font-bold">{a.name}</p>
                  <span className="shrink-0 text-[12px] font-bold text-ink-soft">
                    {a.canWrite ? "Ver y editar" : "Solo ver"}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate({ to: "/", replace: true })}
              className="rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink"
            >
              Entrar a TEAcoge
            </button>
          </div>
        ) : code && details.data && !details.data.used && !details.data.expired ? (
          <form onSubmit={createAccount} className="grid gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="size-5 text-coral" />
              <p className="font-display text-xl">Crea tu contraseña</p>
            </div>
            <p className="text-[14px] text-ink-soft">
              {details.data.name ? `${details.data.name}, t` : "T"}u cuenta se crea al guardar la
              contraseña
              {details.data.email ? `, y entrarás con ${details.data.email}` : ""}.
            </p>
            <div className="rounded-2xl bg-coral/10 px-3 py-2 text-[13px] font-semibold text-ink-soft">
              <ul className="grid gap-0.5">
                {details.data.people.map((p) => (
                  <li key={p.name}>
                    {p.name} · {p.canWrite ? "ver y editar" : "solo ver"}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-canvas px-3">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Mínimo 6 caracteres"
                className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-semibold outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ocultar contraseñas" : "Ver contraseñas"}
                className="shrink-0 text-ink-soft"
              >
                {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              autoComplete="new-password"
              placeholder="Repite la contraseña"
              className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
            />
            {password2.length > 0 && password !== password2 && (
              <p className="text-[13px] font-semibold text-coral">Las contraseñas no coinciden</p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              Crear mi cuenta y entrar
            </button>
          </form>
        ) : sent ? (
          <div className="grid gap-3 text-center">
            <Mail className="mx-auto size-8 text-coral" />
            <p className="font-display text-xl">Mira tu correo</p>
            <p className="text-[14px] text-ink-soft">
              Te enviamos un enlace a {email}. Ábrelo y podrás crear tu contraseña.
            </p>
          </div>
        ) : (
          <>
            <p className="font-display text-xl">Activa tu acceso</p>
            <p className="mt-1 text-[14px] text-ink-soft">
              Escribe tu correo y te enviamos un enlace; al abrirlo crearás tu contraseña y verás tus
              permisos.
            </p>
            {code && details.data && (
              <div className="mt-3 rounded-2xl bg-coral/10 px-3 py-2 text-[13px] font-semibold text-ink-soft">
                {details.data.used ? (
                  <p>Esta invitación ya se ha utilizado.</p>
                ) : (
                  <p>Esta invitación ha caducado; pide una nueva.</p>
                )}
              </div>
            )}
            <form onSubmit={sendLink} className="mt-4 grid gap-3">
              <label className="grid gap-1.5">
                <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                  Tu correo
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                Enviarme el enlace de acceso
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
