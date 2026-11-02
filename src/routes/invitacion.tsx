import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { activateInvite, peekInvite, verifyInviteEmail } from "@/lib/invites.functions";
import { supabase } from "@/integrations/supabase/client";
import { authErrorText } from "@/lib/authErrors";

type Search = { code?: string | undefined };

export const Route = createFileRoute("/invitacion")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): Search => ({
    code: typeof search["code"] === "string" ? search["code"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Validar invitación · TEAcoge" },
      { name: "description", content: "Valida tu correo y el código de invitación antes de establecer tu contraseña y aceptar el acceso en TEAcoge." },
      { property: "og:title", content: "Validar invitación · TEAcoge" },
      { property: "og:description", content: "Confirmación del correo y código de invitación, seguida de una nueva contraseña para activar el acceso." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InvitePage,
});

function InvitePage() {
  const navigate = useNavigate();
  const { code } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [proof, setProof] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [activated, setActivated] = useState(false);
  const activate = useServerFn(activateInvite);
  const verify = useServerFn(verifyInviteEmail);
  const peek = useServerFn(peekInvite);

  const details = useQuery({
    queryKey: ["invite-peek", code],
    enabled: Boolean(code),
    retry: false,
    queryFn: () => code ? peek({ data: { code } }) : Promise.resolve(null),
  });

  const validateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) return;
    setBusy(true);
    setError("");
    try {
      const result = await verify({ data: { code, email, verificationCode } });
      setProof(result.proof);
      setVerificationCode("");
    } catch (err) {
      setError(authErrorText(err, "No se pudo validar el correo y el código"));
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !proof) return;
    if (password !== password2) {
      setError("Las contraseñas no coinciden");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await activate({ data: { code, proof, password } });
      setActivated(true);
      setProof(null);
      window.sessionStorage.removeItem("autoabc-invite");
      const { error: loginError } = await supabase.auth.signInWithPassword({ email: result.email, password });
      setPassword("");
      setPassword2("");
      if (loginError) {
        setError("El acceso está activado. Entra con tu correo y la contraseña que acabas de guardar.");
        return;
      }
      toast.success("Invitación aceptada: contraseña guardada y acceso activado");
      await navigate({ to: "/", replace: true });
    } catch (err) {
      setProof(null);
      setPassword("");
      setPassword2("");
      setError(authErrorText(err, "No se pudo activar la invitación. Valida de nuevo el código."));
    } finally {
      setBusy(false);
    }
  };

  const unavailable = !code || details.isError || (!details.isLoading && (!details.data || details.data.used || details.data.expired));

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-5 flex items-center gap-3">
        <img src="/logo.png" alt="TEAcoge" width={48} height={48} className="size-12 shrink-0 object-contain" />
        <h1 className="text-2xl leading-tight">Activa tu invitación</h1>
      </div>
      <div className="card-note p-5">
        {activated ? (
          <div className="grid gap-3">
            <h2 className="text-xl">Acceso activado</h2>
            {error && <p role="status" className="text-sm text-ink-soft">{error}</p>}
            <Button onClick={() => void navigate({ to: "/", replace: true })}>Entrar a TEAcoge</Button>
          </div>
        ) : details.isLoading && code ? (
          <div role="status" className="flex items-center justify-center gap-2 py-6"><Loader2 className="size-5 animate-spin" />Comprobando invitación…</div>
        ) : unavailable ? (
          <div className="grid gap-3">
            <h2 className="text-xl">Invitación no disponible</h2>
            <p className="text-sm text-ink-soft">{details.data?.used ? "Esta invitación ya se ha utilizado." : "Abre el enlace del correo de invitación. Si ha caducado o es anterior a la validación con código, pide a la familia que envíe una nueva."}</p>
            <Button onClick={() => void navigate({ to: "/" })}>Volver al inicio</Button>
          </div>
        ) : !proof ? (
          <form onSubmit={validateEmail} className="grid gap-4">
            <div className="flex items-center gap-2"><Mail className="size-5 text-coral" /><h2 className="text-xl">1. Valida tu correo</h2></div>
            <label className="grid gap-1.5 text-sm font-semibold">Correo invitado
              <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-w-0 rounded-xl bg-canvas px-3 py-3 outline-none" />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">Código del correo
              <input type="text" required inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className="min-w-0 rounded-xl bg-canvas px-3 py-3 outline-none" />
            </label>
            {error && <p role="alert" className="text-sm text-berry">{error}</p>}
            <Button type="submit" disabled={busy} className="h-auto py-3">{busy && <Loader2 className="animate-spin" />}Validar correo y código</Button>
          </form>
        ) : (
          <form onSubmit={savePassword} className="grid gap-4">
            <div className="flex items-center gap-2"><KeyRound className="size-5 text-coral" /><h2 className="text-xl">2. Establece tu contraseña</h2></div>
            <p className="break-words text-sm text-ink-soft">Correo validado: {email}. Si ya tienes cuenta, esta será tu nueva contraseña.</p>
            <label className="grid gap-1.5 text-sm font-semibold">Nueva contraseña
              <div className="flex items-center gap-2 rounded-xl bg-canvas px-3">
                <input type={showPassword ? "text" : "password"} required minLength={6} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="min-w-0 flex-1 bg-transparent py-3 outline-none" />
                <Button type="button" variant="ghost" size="icon" aria-label={showPassword ? "Ocultar contraseñas" : "Ver contraseñas"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff /> : <Eye />}</Button>
              </div>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">Repite la contraseña
              <input type={showPassword ? "text" : "password"} required minLength={6} maxLength={128} autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} className="min-w-0 rounded-xl bg-canvas px-3 py-3 outline-none" />
            </label>
            {error && <p role="alert" className="text-sm text-berry">{error}</p>}
            <Button type="submit" disabled={busy} className="h-auto py-3">{busy && <Loader2 className="animate-spin" />}Guardar contraseña y aceptar acceso</Button>
          </form>
        )}
      </div>
    </main>
  );
}
