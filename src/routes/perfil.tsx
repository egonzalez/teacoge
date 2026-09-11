import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Camera, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { ChangePasswordDialog } from "@/components/AccountMenu";
import { PageShell } from "@/components/PageShell";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useRole";
import { supabase } from "@/integrations/supabase/client";
import { USER_PHOTO_BUCKET, UserAvatar } from "@/components/UserAvatar";
import { FileInput } from "@/components/FileInput";

export const Route = createFileRoute("/perfil")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Tu perfil · TEAcoge" },
      {
        name: "description",
        content:
          "Cambia tu nombre y tu contraseña en TEAcoge. La contraseña necesita 8 caracteres con mayúsculas, minúsculas y números.",
      },
      { property: "og:title", content: "Tu perfil · TEAcoge" },
      {
        property: "og:description",
        content: "Gestiona tu nombre, tu correo y tu contraseña de acceso a TEAcoge.",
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
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    const meta = user?.user_metadata as { full_name?: string; surname?: string } | undefined;
    if (meta?.full_name) setName(meta.full_name);
    if (meta?.surname) setSurname(meta.surname);
    if (!user) return;
    void supabase.from("profiles").select("avatar_path").eq("id", user.id).maybeSingle().then(({ data }) => {
      setAvatarPath(data?.avatar_path ?? null);
    });
  }, [user]);

  const save = async () => {
    if (!name.trim() || !user) return;
    setSaving(true);
    const { error } = await supabase.auth.updateUser({
      data: { full_name: name.trim(), surname: surname.trim() },
    });
    if (error) {
      setSaving(false);
      toast.error(error.message);
      return;
    }

    let newPath = avatarPath;
    if (photo) {
      const ext = photo.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/perfil-${Date.now()}.${ext}`;
      const uploaded = await supabase.storage.from(USER_PHOTO_BUCKET).upload(path, photo, {
        upsert: true,
        contentType: photo.type,
      });
      if (uploaded.error) {
        setSaving(false);
        toast.error("No se pudo guardar la foto");
        return;
      }
      newPath = path;
    }

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        full_name: name.trim(),
        surname: surname.trim() || null,
        avatar_path: newPath,
      },
      { onConflict: "id" },
    );

    setSaving(false);
    if (profileError) {
      toast.error("No se pudieron guardar los cambios");
      return;
    }
    if (photo) {
      setAvatarPath(newPath);
      setPhoto(null);
      setPreview(null);
    }
    toast.success("Perfil actualizado");
  };

  return (
    <PageShell>
      {() => (
        <div className="surface-white -mx-4 min-h-[80dvh] rounded-md px-4 py-4 sm:mx-0 sm:px-6">
          <h1 className="text-2xl sm:text-3xl">Tu perfil</h1>

          {isAdmin && (
            <p className="mt-3 flex items-center gap-2 rounded-2xl border-2 border-mint/40 bg-mint/10 p-3 text-[13px] font-bold text-mint">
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
                  className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                   Apellidos
                </span>
                <input
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  placeholder="Tu apellido"
                  className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold outline-none"
                />
              </label>
            </div>

            <div className="flex items-center gap-3 rounded-md bg-cream p-3">
              {preview ? (
                <img src={preview} alt="Foto elegida" className="size-16 rounded-md object-cover" />
              ) : (
                <UserAvatar
                  path={avatarPath}
                  name={name || "usuario"}
                  className="size-16"
                  fallback={<span className="grid size-16 place-items-center rounded-md bg-canvas"><Camera className="size-5 text-ink-soft" /></span>}
                />
              )}
              <span className="grid min-w-0 flex-1 gap-1.5">
                <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">Foto de usuario</span>
                <FileInput
                  value={photo}
                  onChange={(file) => {
                    setPhoto(file);
                    setPreview(file ? URL.createObjectURL(file) : null);
                  }}
                  label="Elegir foto"
                  showFileName
                />
              </span>
            </div>

            <label className="grid gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                Correo
              </span>
              <input
                value={user?.email ?? ""}
                readOnly
                className="rounded-2xl bg-cream px-3 py-2.5 text-[15px] font-semibold text-ink-soft outline-none"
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
              className="flex items-center gap-2.5 rounded-2xl bg-canvas px-3 py-3 text-left text-[14px] font-bold"
            >
              <KeyRound className="size-4 text-coral" />
              Cambiar contraseña
            </button>
          </div>

          {pwd && <ChangePasswordDialog onClose={() => setPwd(false)} />}
        </div>
      )}
    </PageShell>
  );
}
