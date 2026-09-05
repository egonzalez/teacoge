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

export type InviteGroup = {
  code: string;
  email: string | null;
  expires_at: string;
  accepted_at: string | null;
  people: { patientId: string; name: string; canWrite: boolean }[];
};

export const listInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<InviteGroup[]> => {
    const { data: rows, error } = await context.supabase
      .from("patient_invites")
      .select(
        "id, code, email, can_write, expires_at, accepted_at, patient_id, patients(first_name)",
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
        if (row.accepted_at) existing.accepted_at = row.accepted_at;
      } else {
        groups.set(row.code, {
          code: row.code,
          email: row.email,
          expires_at: row.expires_at,
          accepted_at: row.accepted_at,
          people: [entry],
        });
      }
    }
    return [...groups.values()];
  });

export const createInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        targets: z
          .array(z.object({ patientId: z.string().uuid(), canWrite: z.boolean() }))
          .min(1, "Selecciona al menos una persona"),
        email: z.string().email().optional().or(z.literal("")),
        role: z.enum(ROLES).default("FAMILY"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const code = makeCode();
    const email = data.email ? data.email.trim().toLowerCase() : null;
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

    const { error: accessError } = await supabaseAdmin.from("patient_access").upsert(
      invites.map((invite) => ({
        patient_id: invite.patient_id,
        user_id: context.userId,
        can_read: invite.can_read,
        can_write: invite.can_write,
        can_view_analytics: invite.can_view_analytics,
      })),
      { onConflict: "patient_id,user_id" },
    );
    if (accessError) throw new Error(accessError.message);

    await supabaseAdmin
      .from("patient_invites")
      .update({ accepted_at: new Date().toISOString(), accepted_by: context.userId })
      .eq("code", code);

    return { patientId: first.patient_id, count: invites.length };
  });

export const peekInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ code: z.string().min(4) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invites } = await supabaseAdmin
      .from("patient_invites")
      .select("can_write, accepted_at, expires_at, patients(first_name)")
      .eq("code", data.code.trim().toUpperCase());
    if (!invites || invites.length === 0) return null;
    const first = invites[0]!;
    return {
      used: invites.every((i) => Boolean(i.accepted_at)),
      expired: new Date(first.expires_at).getTime() < Date.now(),
      people: invites.map((i) => ({
        name: (i.patients as { first_name: string } | null)?.first_name ?? "Persona",
        canWrite: i.can_write,
      })),
    };
  });
