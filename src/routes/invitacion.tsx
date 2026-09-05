import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { useQuery } from "@tanstack/react-query";

import { peekInvite, redeemInvite } from "@/lib/invites.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type Search = { code?: string | undefined };

export const Route = createFileRoute("/invitacion")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    code: typeof search["code"] === "string" ? search["code"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Invitación de acceso · TEA ABALog" },
      {
        name: "description",
        content:
          "Entra con tu correo usando el enlace de invitación de TEA ABALog: sin contraseñas ni cuentas nuevas, solo un enlace de un solo uso.",
      },
      { property: "og:title", content: "Invitación de acceso · TEA ABALog" },
      {
        property: "og:description",
        content: "Acepta la invitación y empieza a registrar por voz en TEA ABALog.",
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
  const [redeeming, setRedeeming] = useState(false);
  const redeem = useServerFn(redeemInvite);
  const peek = useServerFn(peekInvite);
  const details = useQuery({
    queryKey: ["invite-peek", code],
    enabled: Boolean(code),
    queryFn: () => peek({ data: { code: code! } }),
  });

  useEffect(() => {
    if (loading || !user || redeeming) return;
    const stored = code ?? window.sessionStorage.getItem("autoabc-invite");
    setRedeeming(true);
    void supabase
      .from("profiles")
      .upsert({ id: user.id, email: user.email ?? null }, { onConflict: "id" });
    if (!stored) {
      navigate({ to: "/", replace: true });
      return;
    }
    window.sessionStorage.removeItem("autoabc-invite");
    redeem({ data: { code: stored } })
      .then(() => toast.success("Invitación aceptada: ya tienes acceso"))
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : "No se pudo usar la invitación"),
      )
      .finally(() => navigate({ to: "/", replace: true }));
  }, [loading, user, code, navigate, redeem, redeeming]);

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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-coral font-display text-base font-semibold text-ink">
          AB
        </span>
        <div>
          <h1 className="text-2xl leading-tight">TEA ABALog</h1>
          <p className="text-[13px] text-ink-soft">Te han invitado a registrar</p>
        </div>
      </div>

      <div className="card-note p-5">
        {loading || (user && redeeming) ? (
          <div className="grid place-items-center gap-3 py-6 text-center">
            <Loader2 className="size-6 animate-spin text-coral" />
            <p className="text-[14px] text-ink-soft">Comprobando tu invitación…</p>
          </div>
        ) : sent ? (
          <div className="grid gap-3 text-center">
            <Mail className="mx-auto size-8 text-coral" />
            <p className="font-display text-xl">Mira tu correo</p>
            <p className="text-[14px] text-ink-soft">
              Te enviamos un enlace a {email}. Ábrelo desde este móvil y entrarás directamente, sin
              contraseñas.
            </p>
          </div>
        ) : (
          <>
            <p className="font-display text-xl">Entra con tu correo</p>
            <p className="mt-1 text-[14px] text-ink-soft">
              No necesitas crear ninguna cuenta ni recordar contraseñas: te enviamos un enlace de un
              solo uso.
            </p>
            {code && (
              <div className="mt-3 rounded-xl border-2 border-coral/40 bg-coral/10 px-3 py-2">
                <p className="font-display text-[15px] font-semibold tracking-wide text-coral">
                  Invitación {code}
                </p>
                {details.data && (
                  <div className="mt-0.5 text-[13px] font-semibold text-ink-soft">
                    {details.data.used ? (
                      <p>Esta invitación ya se ha utilizado.</p>
                    ) : details.data.expired ? (
                      <p>Esta invitación ha caducado; pide una nueva.</p>
                    ) : (
                      <ul className="grid gap-0.5">
                        {details.data.people.map((p) => (
                          <li key={p.name}>
                            {p.name} ·{" "}
                            {p.canWrite ? "puedes añadir y editar registros" : "solo visualizar"}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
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
                  className="rounded-xl border-2 border-ink/10 bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-ink disabled:opacity-60"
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
