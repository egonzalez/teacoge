import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { useServerFn } from "@tanstack/react-start";

import { redeemInvite } from "@/lib/invites.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PROFILE_CHOICES } from "@/lib/roles";
import { USER_PHOTO_BUCKET } from "@/components/UserAvatar";

/** Al crear cuenta solo se ofrecen los perfiles de familia. */
const SIGNUP_CHOICES = PROFILE_CHOICES.filter((c) => c.role === "FAMILY");

async function savePendingAvatar(userId: string, dataUrl?: string) {
  if (!dataUrl) return;
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${userId}/perfil.jpg`;
  const upload = await supabase.storage.from(USER_PHOTO_BUCKET).upload(path, blob, {
    upsert: true,
    contentType: "image/jpeg",
  });
  if (upload.error) throw upload.error;
  await supabase.from("profiles").update({ avatar_path: path }).eq("id", userId);
  await supabase.auth.updateUser({ data: { avatar_data: null } });
}

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Entrar · TEAcoge" },
      {
        name: "description",
        content:
          "Accede a TEAcoge con tu correo para registrar por voz descanso, alimentación, esfínteres y conductas ABC.",
      },
      { property: "og:title", content: "Entrar · TEAcoge" },
      {
        property: "og:description",
        content:
          "Registro por voz de crisis, descanso, alimentación, esfínteres y medicación para personas con TEA.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("theme-light");
    root.style.colorScheme = "light";
    return () => {
      root.classList.remove("theme-light");
      root.style.colorScheme = "dark";
    };
  }, []);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [profileKind, setProfileKind] = useState("MOTHER");
  const choice = SIGNUP_CHOICES.find((c) => c.key === profileKind) ?? SIGNUP_CHOICES[0]!;
  const role = choice.role;
  const relation = choice.relation;
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [sentKind, setSentKind] = useState<"signup" | "recovery">("signup");
  const redeem = useServerFn(redeemInvite);

  useEffect(() => {
    if (loading || !user) return;
    const meta = user.user_metadata as {
      full_name?: string;
      surname?: string;
      role?: string;
      relation?: string;
      avatar_data?: string;
    } | undefined;
    void (async () => {
      await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email ?? null,
          full_name: meta?.full_name ?? null,
          surname: meta?.surname ?? null,
          role: (meta?.role as "FAMILY" | "THERAPIST" | "EDUCATOR") ?? "FAMILY",
          relation: meta?.relation ?? null,
        },
        { onConflict: "id" },
      );
      await savePendingAvatar(user.id, meta?.avatar_data);
    })().catch(() => toast.error("La cuenta está activa, pero no se pudo guardar la foto"));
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

  /** Envía el enlace para crear una contraseña nueva. */
  const recover = async () => {
    if (!email.trim()) {
      toast.error("Escribe tu correo para enviarte el enlace");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/nueva-contrasena`,
      });
      if (error) throw error;
      setSentKind("recovery");
      setSent(true);
      toast.success("Te enviamos un enlace para cambiar la contraseña");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo enviar el enlace");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        if (password !== password2) {
          toast.error("Las contraseñas no coinciden. Escríbelas de nuevo.");
          setBusy(false);
          return;
        }
        const avatarData = undefined;
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: "https://appteacoge.teacoge.org",
            data: { full_name: name.trim(), surname: surname.trim(), role, relation, avatar_data: avatarData },
          },
        });
        if (error) {
          if (/already|registered|exists/i.test(error.message))
            throw new Error("Ya existe una cuenta con este correo. Entra con tu contraseña o pide un enlace de recuperación.");
          throw error;
        }
        // Con correo duplicado Supabase no da error: devuelve el usuario sin identidades.
        if (data.user && (data.user.identities?.length ?? 1) === 0)
          throw new Error("Ya existe una cuenta con este correo. Entra con tu contraseña o pide un enlace de recuperación.");
        if (!data.session) {
          setSentKind("signup");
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
          alt="TEAcoge"
          width={44}
          height={44}
          className="size-11 rounded-2xl"
        />
        <div>
          <h1 className="text-2xl leading-tight">Iniciar sesión en TEAcoge</h1>
          <p className="text-[13px] text-ink-soft">
            Registro por voz de crisis, descanso, alimentación, esfínteres y
            medicación para personas con TEA.
          </p>
          <p className="mt-1 text-[12px] text-ink-soft">
            Crea y comparte el acceso con familia, terapeutas y docentes.
          </p>
        </div>
      </div>

      <div className="card-note p-5">
        {sent ? (
          <div className="grid gap-3 text-center">
            <Mail className="mx-auto size-8 text-coral" />
            <p className="font-display text-xl">
              {sentKind === "recovery" ? "Revisa tu correo" : "Confirma tu correo"}
            </p>
            <p className="text-[14px] text-ink-soft">
              {sentKind === "recovery"
                ? `Te enviamos un enlace a ${email}. Ábrelo para crear una contraseña nueva.`
                : `Te enviamos un enlace a ${email}. Ábrelo para activar la cuenta y entrar.`}
            </p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="mx-auto rounded-2xl bg-canvas px-4 py-2.5 text-[14px] font-bold"
            >
              Volver
            </button>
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
                      ? "rounded-2xl border-2 border-coral bg-coral py-2.5 text-[13px] font-bold text-coral-ink"
                      : "rounded-2xl bg-canvas py-2.5 text-[13px] font-bold"
                  }
                >
                  {m === "signin" ? "Entrar" : "Crear cuenta"}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="mt-4 grid gap-3">
              {mode === "signup" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-2">
                  <label className="grid min-w-0 gap-1.5">
                    <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                      Nombre
                    </span>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="given-name"
                      className="w-full rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                    />
                  </label>
                  <label className="grid min-w-0 gap-1.5">
                    <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                      Apellidos
                    </span>
                    <input
                      required
                      value={surname}
                      onChange={(e) => setSurname(e.target.value)}
                      autoComplete="family-name"
                      className="w-full rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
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
                    value={profileKind}
                    onChange={(e) => setProfileKind(e.target.value)}
                    className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                  >
                    {SIGNUP_CHOICES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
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
                  className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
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
                  className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                />
              </label>
              {mode === "signup" && (
                <label className="grid gap-1.5">
                  <span className="text-[12px] font-bold tracking-wide text-ink-soft uppercase">
                    Repite la contraseña
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password2}
                    onChange={(e) => setPassword2(e.target.value)}
                    autoComplete="new-password"
                    className="rounded-2xl bg-canvas px-3 py-3 text-[15px] font-semibold outline-none"
                  />
                  {password2.length > 0 && password2 !== password && (
                    <span className="text-[12px] font-bold text-coral">
                      Las contraseñas no coinciden
                    </span>
                  )}
                </label>
              )}
              <button
                type="submit"
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-2xl bg-coral py-3.5 text-[15px] font-bold text-coral-ink disabled:opacity-60"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {mode === "signin" ? "Entrar" : "Crear cuenta"}
              </button>
            </form>

            {mode === "signin" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void recover()}
                className="mt-3 w-full rounded-2xl bg-canvas py-3 text-[14px] font-bold disabled:opacity-60"
              >
                He olvidado mi contraseña
              </button>
            )}


          </>
        )}
      </div>
    </main>
  );
}
