import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hashInvitationSecret, randomInvitationToken, randomVerificationCode } from "./invitationSecurity";
import { accessProfileLabel, invitationProfileSchema } from "./accessProfiles";

export type AccessEntry = {
  userId: string;
  name: string;
  email: string | null;
  canWrite: boolean;
  isOwner: boolean;
  role: string | null;
  relation: string | null;
  level: "ADMIN" | "WRITE" | "READ";
};

export type PendingInvite = {
  code: string;
  email: string | null;
  name: string | null;
  role: string | null;
  relation: string | null;
  canWrite: boolean;
  expiresAt: string;
};

type Ctx = { supabase: { from: (t: string) => any }; userId: string };

async function isPlatformAdmin(context: Ctx) {
  const { data } = await context.supabase
    .from("user_roles")
    .select("id")
    .eq("user_id", context.userId)
    .eq("role", "ADMIN")
    .maybeSingle();
  return Boolean(data);
}

async function assertCanManage(context: Ctx, patientId: string) {
  const { data: patient, error } = await context.supabase
    .from("patients")
    .select("id, created_by")
    .eq("id", patientId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!patient) throw new Error("No se encuentra esa persona.");
  if (patient.created_by === context.userId) return patient;
  if (await isPlatformAdmin(context)) return patient;
  // Cualquier madre o padre con acceso a la persona puede invitar.
  const { data: mine } = await context.supabase
    .from("patient_access")
    .select("role")
    .eq("patient_id", patientId)
    .eq("user_id", context.userId)
    .maybeSingle();
  if (mine?.role === "FAMILY") return patient;
  throw new Error("Solo la madre o el padre pueden invitar y gestionar accesos.");
}

const displayName = (p: { full_name: string | null; surname: string | null; email: string | null }) =>
  [p.full_name, p.surname].filter(Boolean).join(" ").trim() || p.email || "Sin nombre";

const PUBLIC_APP_ORIGIN = "https://appteacoge.teacoge.org";

export const listAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ patientId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const patient = await assertCanManage(context as unknown as Ctx, data.patientId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows, error } = await supabaseAdmin
      .from("patient_access")
      .select("user_id, can_write, role, relation")
      .eq("patient_id", data.patientId);
    if (error) throw new Error(error.message);

    const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
    const { data: people } = ids.length
      ? await supabaseAdmin.from("profiles").select("id, full_name, surname, email, role, relation").in("id", ids)
      : {
          data: [] as {
            id: string;
            full_name: string | null;
            surname: string | null;
            email: string | null;
            role: string | null;
            relation: string | null;
          }[],
        };
    const byId = new Map((people ?? []).map((p) => [p.id, p]));

    const entries: AccessEntry[] = (rows ?? []).map((r) => {
      const profile = byId.get(r.user_id);
      const isOwner = r.user_id === patient.created_by;
      return {
        userId: r.user_id,
        name: profile ? displayName(profile) : "Usuario",
        email: profile?.email ?? null,
        canWrite: r.can_write,
        isOwner,
        role: (r as { role?: string | null }).role ?? profile?.role ?? null,
        relation: r.relation ?? profile?.relation ?? null,
        level: isOwner ? ("ADMIN" as const) : r.can_write ? ("WRITE" as const) : ("READ" as const),
      };
    });

    const { data: invites } = await supabaseAdmin
      .from("patient_invites")
      .select("code, email, full_name, surname, role, relation, can_write, expires_at, accepted_at")
      .eq("patient_id", data.patientId)
      .is("accepted_at", null);

    const pending: PendingInvite[] = (invites ?? [])
      .filter((i) => new Date(i.expires_at).getTime() > Date.now())
      .map((i) => ({
        code: i.code,
        email: i.email,
        name: [i.full_name, i.surname].filter(Boolean).join(" ").trim() || null,
        role: (i as { role?: string | null }).role ?? null,
        relation: i.relation,
        canWrite: i.can_write,
        expiresAt: i.expires_at,
      }));

    return { entries, pending };
  });

/** Invitaciones pendientes (usuarios aún inactivos) de las personas indicadas. */
export const listPendingInvites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ patientIds: z.array(z.string().uuid()) }).parse(data))
  .handler(async ({ data, context }): Promise<(PendingInvite & { patientId: string })[]> => {
    if (data.patientIds.length === 0) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const admin = await isPlatformAdmin(context as unknown as Ctx);
    let allowed = data.patientIds;
    if (!admin) {
      const { data: mine } = await supabaseAdmin
        .from("patients")
        .select("id")
        .in("id", data.patientIds)
        .eq("created_by", context.userId);
      allowed = (mine ?? []).map((p) => p.id);
    }
    if (allowed.length === 0) return [];

    const { data: invites, error } = await supabaseAdmin
      .from("patient_invites")
      .select("patient_id, code, email, full_name, surname, role, relation, can_write, expires_at, accepted_at")
      .in("patient_id", allowed)
      .is("accepted_at", null);
    if (error) throw new Error(error.message);

    return (invites ?? [])
      .filter((i) => new Date(i.expires_at).getTime() > Date.now())
      .map((i) => ({
        patientId: i.patient_id,
        code: i.code,
        email: i.email,
        name: [i.full_name, i.surname].filter(Boolean).join(" ").trim() || null,
        role: (i as { role?: string | null }).role ?? null,
        relation: i.relation,
        canWrite: i.can_write,
        expiresAt: i.expires_at,
      }));
  });

export const shareAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        patientId: z.string().uuid(),
        email: z.string().email("Escribe un correo válido"),
        name: z.string().trim().min(1, "Escribe el nombre").max(100),
        surname: z.string().trim().min(1, "Escribe los apellidos").max(150),
        canWrite: z.boolean(),
        origin: z.string().url().optional(),
      })
      .and(invitationProfileSchema)
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertCanManage(context as unknown as Ctx, data.patientId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.trim().toLowerCase();

    const code = randomInvitationToken();
    const verificationCode = randomVerificationCode();

    // Se retiran invitaciones anteriores del mismo correo para esta persona,
    // de forma que reenviar siempre deje una sola invitación válida.
    await supabaseAdmin
      .from("patient_invites")
      .delete()
      .eq("patient_id", data.patientId)
      .ilike("email", email);

    // La invitación guarda el perfil otorgado y los permisos sobre la persona,
    // y solo es válida durante 7 días.
    const { error } = await supabaseAdmin.from("patient_invites").insert({
      patient_id: data.patientId,
      code,
      email,
      full_name: data.name,
      surname: data.surname,
      role: data.role,
      relation: data.relation ?? null,
      can_read: true,
      can_write: data.canWrite,
      can_view_analytics: false,
      created_by: context.userId,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
    if (error) throw new Error(error.message);

    const { error: verificationError } = await supabaseAdmin.from("invitation_verifications").insert({
      token: code,
      code_hash: await hashInvitationSecret(`${code}:${verificationCode}`),
    });
    if (verificationError) throw new Error("No se pudo preparar la verificación de la invitación.");

    const link = `/invitacion?code=${code}`;
    let emailed = false;
    {
      // La cuenta NO se crea todavía: la invitación guarda nombre, apellidos,
      // perfil y permisos, y la cuenta nace al crear la contraseña.
      // El enlace del correo siempre usa el dominio público. El origen recibido
      // puede ser localhost durante una prueba y nunca debe llegar al destinatario.
      const activationUrl = `${PUBLIC_APP_ORIGIN}${link}`;
      try {
        const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
        const { data: patient } = await supabaseAdmin
          .from("patients")
          .select("first_name")
          .eq("id", data.patientId)
          .maybeSingle();
        const sent = await sendTemplateEmail("access-invitation", email, {
          templateData: {
            name: data.name,
            patientName: patient?.first_name ?? "una persona",
            activationUrl,
            accessLevel: data.canWrite ? "Edición" : "Solo ver",
            profileLabel: accessProfileLabel(data.role, data.relation),
            recipientEmail: email,
            invitationCode: verificationCode,
          },
          idempotencyKey: `access-invitation-${data.patientId}-${code}`,
        });
        emailed = sent.sent;
      } catch (emailError) {
        console.error(
          "No se pudo enviar el correo de invitación",
          emailError instanceof Error ? emailError.message : String(emailError),
        );
      }
    }
    return { granted: false as const, link, emailed };
  });

export type MyAccess = {
  patientId: string;
  name: string;
  canWrite: boolean;
  isOwner: boolean;
};

export const listMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyAccess[]> => {
    const { data: rows, error } = await context.supabase
      .from("patient_access")
      .select("patient_id, can_write, patients(first_name, created_by)")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r: any) => ({
      patientId: r.patient_id,
      name: r.patients?.first_name ?? "Persona",
      canWrite: r.can_write,
      isOwner: r.patients?.created_by === context.userId,
    }));
  });

export const setAccessLevel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        patientId: z.string().uuid(),
        userId: z.string().uuid(),
        canWrite: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertCanManage(context as unknown as Ctx, data.patientId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("patient_access")
      .update({ can_write: data.canWrite })
      .eq("patient_id", data.patientId)
      .eq("user_id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const revokeAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ patientId: z.string().uuid(), userId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const patient = await assertCanManage(context as unknown as Ctx, data.patientId);
    if (patient.created_by === data.userId)
      throw new Error("No se puede quitar el acceso de quien creó a esta persona.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("patient_access")
      .delete()
      .eq("patient_id", data.patientId)
      .eq("user_id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const cancelInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ patientId: z.string().uuid(), code: z.string().min(4) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertCanManage(context as unknown as Ctx, data.patientId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("patient_invites")
      .delete()
      .eq("patient_id", data.patientId)
      .eq("code", data.code);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
