import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const HISTORY_SIZE = 5;

export const passwordRules = [
  { label: "Al menos 8 caracteres", test: (v: string) => v.length >= 8 },
  { label: "Una letra mayúscula", test: (v: string) => /[A-ZÁÉÍÓÚÜÑ]/.test(v) },
  { label: "Una letra minúscula", test: (v: string) => /[a-záéíóúüñ]/.test(v) },
  { label: "Un número", test: (v: string) => /\d/.test(v) },
];

export function passwordIssues(value: string) {
  return passwordRules.filter((r) => !r.test(value)).map((r) => r.label);
}

async function fingerprint(userId: string, password: string) {
  const pepper = process.env["PASSWORD_HISTORY_PEPPER"] ?? "";
  const bytes = new TextEncoder().encode(`${userId}:${pepper}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        currentPassword: z.string().min(1, "Escribe tu contraseña actual"),
        newPassword: z
          .string()
          .min(8, "La nueva contraseña debe tener al menos 8 caracteres")
          .regex(/[A-ZÁÉÍÓÚÜÑ]/, "Debe incluir una letra mayúscula")
          .regex(/[a-záéíóúüñ]/, "Debe incluir una letra minúscula")
          .regex(/\d/, "Debe incluir un número")
          .max(72, "La contraseña es demasiado larga"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const email = (context.claims as { email?: string } | null)?.email;
    if (!email) throw new Error("No pudimos identificar tu correo.");
    if (data.currentPassword === data.newPassword)
      throw new Error("La nueva contraseña debe ser distinta de la actual.");

    const { createClient } = await import("@supabase/supabase-js");
    const check = createClient(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_PUBLISHABLE_KEY"]!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { error: signInError } = await check.auth.signInWithPassword({
      email,
      password: data.currentPassword,
    });
    if (signInError) throw new Error("La contraseña actual no es correcta.");
    await check.auth.signOut();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const nextHash = await fingerprint(userId, data.newPassword);
    const { data: history, error: historyError } = await supabaseAdmin
      .from("password_history")
      .select("id, hash, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(HISTORY_SIZE);
    if (historyError) throw new Error(historyError.message);
    if ((history ?? []).some((h) => h.hash === nextHash))
      throw new Error("No puedes reutilizar ninguna de tus últimas 5 contraseñas.");

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: data.newPassword,
    });
    if (updateError) throw new Error(updateError.message);

    const currentHash = await fingerprint(userId, data.currentPassword);
    await supabaseAdmin
      .from("password_history")
      .insert([{ user_id: userId, hash: currentHash }, { user_id: userId, hash: nextHash }]);

    const { data: all } = await supabaseAdmin
      .from("password_history")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    const stale = (all ?? []).slice(HISTORY_SIZE).map((r) => r.id);
    if (stale.length > 0)
      await supabaseAdmin.from("password_history").delete().in("id", stale);

    return { ok: true };
  });
