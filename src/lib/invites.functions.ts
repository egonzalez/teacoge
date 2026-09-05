import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ROLES = ["FAMILY", "THERAPIST", "EDUCATOR", "PATIENT_TEA"] as const;

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}

export const listInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ patientId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("patient_invites")
      .select("id, code, email, role, can_write, can_view_analytics, expires_at, accepted_at")
      .eq("patient_id", data.patientId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const createInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        patientId: z.string().uuid(),
        email: z.string().email().optional().or(z.literal("")),
        role: z.enum(ROLES).default("FAMILY"),
        canWrite: z.boolean().default(true),
        canViewAnalytics: z.boolean().default(false),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const code = makeCode();
    const { error } = await context.supabase.from("patient_invites").insert({
      patient_id: data.patientId,
      code,
      email: data.email ? data.email.trim().toLowerCase() : null,
      role: data.role,
      can_read: true,
      can_write: data.canWrite,
      can_view_analytics: data.canViewAnalytics,
    });
    if (error) throw new Error(error.message);
    return { code };
  });

export const revokeInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("patient_invites").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const redeemInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ code: z.string().min(4) }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim().toUpperCase();

    const { data: invite, error } = await supabaseAdmin
      .from("patient_invites")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!invite) throw new Error("La invitación no existe o ya se usó.");
    if (invite.accepted_at) throw new Error("Esa invitación ya se ha utilizado.");
    if (new Date(invite.expires_at).getTime() < Date.now())
      throw new Error("La invitación ha caducado. Pide una nueva.");

    const { error: accessError } = await supabaseAdmin.from("patient_access").upsert(
      {
        patient_id: invite.patient_id,
        user_id: context.userId,
        can_read: invite.can_read,
        can_write: invite.can_write,
        can_view_analytics: invite.can_view_analytics,
      },
      { onConflict: "patient_id,user_id" },
    );
    if (accessError) throw new Error(accessError.message);

    await supabaseAdmin
      .from("patient_invites")
      .update({ accepted_at: new Date().toISOString(), accepted_by: context.userId })
      .eq("id", invite.id);


    return { patientId: invite.patient_id };
  });

export const peekInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ code: z.string().min(4) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invite } = await supabaseAdmin
      .from("patient_invites")
      .select("can_write, accepted_at, expires_at")
      .eq("code", data.code.trim().toUpperCase())
      .maybeSingle();
    if (!invite) return null;
    return {
      canWrite: invite.can_write,
      used: Boolean(invite.accepted_at),
      expired: new Date(invite.expires_at).getTime() < Date.now(),
    };
  });
