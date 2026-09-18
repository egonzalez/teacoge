import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ROLES = ["FAMILY", "THERAPIST", "EDUCATOR", "SUPPORT", "PATIENT_TEA"] as const;

function makeCode() {
  let out = "";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (const b of bytes) out += String(b % 10);
  return out;
}

export type InviteGroup = {
  code: string;
  email: string | null;
  role: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  accepted_name: string | null;
  people: { patientId: string; name: string; canWrite: boolean }[];
};

export const listInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<InviteGroup[]> => {
    const { data: rows, error } = await context.supabase
      .from("patient_invites")
      .select(
        "id, code, email, role, can_write, created_at, expires_at, accepted_at, accepted_by, patient_id, patients(first_name)",
      )
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const groups = new Map<string, InviteGroup>();
    for (const row of rows ?? []) {
      const person = row.patients as { first_name: string } | null;
      const existing = groups.get(row.code);
      const entry: InviteGroup["people"][number] = {
        patientId: row.patient_id,
        name: person?.first_name ?? "Persona",
        canWrite: row.can_write,
      };
      if (existing) {
        existing.people.push(entry);
        if (row.accepted_at) {
          existing.accepted_at = row.accepted_at;
          existing.accepted_by = row.accepted_by;
        }
      } else {
        groups.set(row.code, {
          code: row.code,
          email: row.email,
          role: row.role,
          created_at: row.created_at,
          expires_at: row.expires_at,
          accepted_at: row.accepted_at,
          accepted_by: row.accepted_by,
          accepted_name: null,
          people: [entry],
        });
      }
    }

    const list = [...groups.values()];
    const ids = [...new Set(list.map((g) => g.accepted_by).filter((v): v is string => Boolean(v)))];
    if (ids.length > 0) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: people } = await supabaseAdmin
        .from("profiles")
        .select("id, full_name, surname, email")
        .in("id", ids);
      const byId = new Map(
        (people ?? []).map((p) => [
          p.id,
          [p.full_name, p.surname].filter(Boolean).join(" ").trim() || p.email || null,
        ]),
      );
      for (const g of list) if (g.accepted_by) g.accepted_name = byId.get(g.accepted_by) ?? null;
    }
    return list;
  });

export const createInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        targets: z
          .array(z.object({ patientId: z.string().uuid(), canWrite: z.boolean() }))
          .min(1, "Selecciona al menos una persona"),
        email: z.string().email("Escribe un correo válido"),
        role: z.enum(ROLES).default("FAMILY"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const code = makeCode();
    const email = data.email.trim().toLowerCase();

    const { data: adminRow } = await context.supabase
      .from("user_roles")
      .select("id")
      .eq("user_id", context.userId)
      .eq("role", "ADMIN")
      .maybeSingle();
    const isAdmin = Boolean(adminRow);

    if (!isAdmin) {
      const { data: owned, error: ownedError } = await context.supabase
        .from("patients")
        .select("id")
        .in(
          "id",
          data.targets.map((t) => t.patientId),
        )
        .eq("created_by", context.userId);
      if (ownedError) throw new Error(ownedError.message);
      if ((owned?.length ?? 0) !== data.targets.length)
        throw new Error("Solo puedes compartir el acceso de las personas que has creado.");
    }
    const { error } = await context.supabase.from("patient_invites").insert(
      data.targets.map((t) => ({
        patient_id: t.patientId,
        code,
        email,
        role: data.role,
        can_read: true,
        can_write: t.canWrite,
        can_view_analytics: false,
      })),
    );
    if (error) throw new Error(error.message);
    return { code };
  });

export const revokeInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ code: z.string().min(4) }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("patient_invites")
      .delete()
      .eq("code", data.code.trim().toUpperCase());
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const redeemInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ code: z.string().min(4) }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim().toUpperCase();

    const { data: invites, error } = await supabaseAdmin
      .from("patient_invites")
      .select("*")
      .eq("code", code);
    if (error) throw new Error(error.message);
    if (!invites || invites.length === 0) throw new Error("La invitación no existe o ya se usó.");

    const first = invites[0]!;
    if (invites.every((i) => i.accepted_at)) throw new Error("Esa invitación ya se ha utilizado.");
    if (new Date(first.expires_at).getTime() < Date.now())
      throw new Error("La invitación ha caducado. Pide una nueva.");

    const { data: authUser, error: authUserError } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    if (authUserError || !authUser.user) throw new Error("No se pudo comprobar la cuenta invitada.");
    if ((authUser.user.email ?? "").toLowerCase() !== (first.email ?? "").toLowerCase())
      throw new Error("Esta invitación pertenece a otro correo.");
    if (authUser.user.user_metadata?.["password_set"] !== true)
      throw new Error("Primero debes crear y confirmar tu contraseña inicial.");

    const { error: accessError } = await supabaseAdmin.from("patient_access").upsert(
      invites.map((invite) => ({
        patient_id: invite.patient_id,
        user_id: context.userId,
        can_read: invite.can_read,
        can_write: invite.can_write,
        can_view_analytics: invite.can_view_analytics,
        role: invite.role,
      })),
      { onConflict: "patient_id,user_id" },
    );
    if (accessError) throw new Error(accessError.message);

    // Garantiza que el nivel guardado en la invitación sea el que queda,
    // incluso si ya existía una fila de acceso previa.
    for (const invite of invites) {
      const { error: levelError } = await supabaseAdmin
        .from("patient_access")
        .update({
          can_read: invite.can_read,
          can_write: invite.can_write,
          can_view_analytics: invite.can_view_analytics,
          role: invite.role,
        })
        .eq("patient_id", invite.patient_id)
        .eq("user_id", context.userId);
      if (levelError) throw new Error(levelError.message);
    }

    const acceptedAt = new Date().toISOString();
    const { error: acceptedError } = await supabaseAdmin
      .from("patient_invites")
      .update({ accepted_at: acceptedAt, accepted_by: context.userId })
      .eq("code", code);
    if (acceptedError) throw new Error(acceptedError.message);

    const { error: activationError } = await supabaseAdmin
      .from("profiles")
      .update({ activated_at: acceptedAt })
      .eq("id", context.userId);
    if (activationError) throw new Error(activationError.message);

    return { patientId: first.patient_id, count: invites.length };
  });

/**
 * Aplica todas las invitaciones pendientes del correo de la cuenta que entra.
 * No necesita código: sirve tanto al abrir el enlace como al entrar luego
 * normalmente, para que la persona invitada nunca se quede sin sus personas.
 */
export const claimMyInvites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const email = (authUser?.user?.email ?? "").toLowerCase();
    if (!email) return { granted: 0 };

    const { data: invites, error } = await supabaseAdmin
      .from("patient_invites")
      .select("*")
      .ilike("email", email);
    if (error) throw new Error(error.message);

    const pending = (invites ?? []).filter(
      (i) => new Date(i.expires_at).getTime() >= Date.now(),
    );
    if (pending.length === 0) return { granted: 0 };

    const { error: accessError } = await supabaseAdmin.from("patient_access").upsert(
      pending.map((invite) => ({
        patient_id: invite.patient_id,
        user_id: context.userId,
        can_read: invite.can_read,
        can_write: invite.can_write,
        can_view_analytics: invite.can_view_analytics,
        role: invite.role,
      })),
      { onConflict: "patient_id,user_id" },
    );
    if (accessError) throw new Error(accessError.message);

    const now = new Date().toISOString();
    for (const invite of pending) {
      await supabaseAdmin
        .from("patient_invites")
        .update({ accepted_at: invite.accepted_at ?? now, accepted_by: context.userId })
        .eq("id", invite.id);
    }
    await supabaseAdmin
      .from("profiles")
      .update({ activated_at: now })
      .eq("id", context.userId)
      .is("activated_at", null);

    return { granted: pending.length };
  });

/**
 * Crea la cuenta en el momento en que la persona invitada elige su contraseña,
 * con el perfil, nombre y permisos que se guardaron en la invitación.
 * Antes de esto no existe ninguna cuenta.
 */
export const activateInvite = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        code: z.string().min(4),
        password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim();

    const { data: invites, error } = await supabaseAdmin
      .from("patient_invites")
      .select("*")
      .eq("code", code);
    if (error) throw new Error(error.message);
    if (!invites || invites.length === 0) throw new Error("La invitación no existe.");

    const first = invites[0]!;
    if (invites.every((i) => i.accepted_at)) throw new Error("Esa invitación ya se ha utilizado.");
    if (new Date(first.expires_at).getTime() < Date.now())
      throw new Error("La invitación ha caducado. Pide una nueva.");

    const email = (first.email ?? "").toLowerCase();
    if (!email) throw new Error("La invitación no tiene correo.");

    const metadata = {
      full_name: first.full_name ?? null,
      surname: first.surname ?? null,
      role: first.role,
      password_set: true,
    };

    // ¿Existe ya la cuenta de ese correo?
    let userId: string | null = null;
    for (let page = 1; page <= 10 && !userId; page++) {
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      const users = list?.users ?? [];
      const found = users.find((u) => (u.email ?? "").toLowerCase() === email);
      if (found) userId = found.id;
      if (users.length < 200) break;
    }

    if (userId) {
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password: data.password,
        email_confirm: true,
        user_metadata: metadata,
      });
      if (updateError) throw new Error(updateError.message);
    } else {
      const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: data.password,
        email_confirm: true,
        user_metadata: metadata,
      });
      if (createError || !created.user) throw new Error(createError?.message ?? "No se pudo crear la cuenta.");
      userId = created.user.id;
    }

    const now = new Date().toISOString();
    const { error: profileError } = await supabaseAdmin.from("profiles").upsert(
      {
        id: userId,
        email,
        full_name: first.full_name,
        surname: first.surname,
        role: first.role,
        activated_at: now,
      },
      { onConflict: "id" },
    );
    if (profileError) throw new Error(profileError.message);

    // Los permisos guardados en la invitación quedan listos al instante.
    const { error: accessError } = await supabaseAdmin.from("patient_access").upsert(
      invites.map((invite) => ({
        patient_id: invite.patient_id,
        user_id: userId!,
        can_read: invite.can_read,
        can_write: invite.can_write,
        can_view_analytics: invite.can_view_analytics,
        role: invite.role,
      })),
      { onConflict: "patient_id,user_id" },
    );
    if (accessError) throw new Error(accessError.message);
    for (const invite of invites) {
      await supabaseAdmin
        .from("patient_access")
        .update({
          can_read: invite.can_read,
          can_write: invite.can_write,
          can_view_analytics: invite.can_view_analytics,
          role: invite.role,
        })
        .eq("patient_id", invite.patient_id)
        .eq("user_id", userId);
    }

    await supabaseAdmin
      .from("patient_invites")
      .update({ accepted_at: now, accepted_by: userId })
      .eq("code", code);

    return { email, people: invites.length };
  });

export const peekInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ code: z.string().min(4) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invites } = await supabaseAdmin
      .from("patient_invites")
      .select("can_write, accepted_at, expires_at, email, full_name, surname, patients(first_name)")
      .eq("code", data.code.trim().toUpperCase());
    if (!invites || invites.length === 0) return null;
    const first = invites[0]!;
    return {
      used: invites.every((i) => Boolean(i.accepted_at)),
      expired: new Date(first.expires_at).getTime() < Date.now(),
      email: first.email,
      name: [first.full_name, first.surname].filter(Boolean).join(" ").trim() || null,
      people: invites.map((i) => ({
        name: (i.patients as { first_name: string } | null)?.first_name ?? "Persona",
        canWrite: i.can_write,
      })),
    };
  });
