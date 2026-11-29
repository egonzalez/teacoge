import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hashInvitationSecret, invitationActivation, invitationCredentials, invitationToken, randomInvitationToken } from "./invitationSecurity";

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

// Legacy creation cannot issue invitations without the email challenge.
export const createInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => data)
  .handler(async () => {
    throw new Error("Envía la invitación desde los accesos de la persona.");
  });

export const revokeInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ code: z.string().min(4) }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("patient_invites")
      .delete()
      .eq("code", data.code.trim());
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Legacy acceptance paths must never bypass email-code/password verification.
export const redeemInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ code: z.string().max(64) }).parse(data))
  .handler(async () => {
    throw new Error("Abre el enlace del correo, valida el código y establece una contraseña.");
  });

export const claimMyInvites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ granted: 0 }));

export const verifyInviteEmail = createServerFn({ method: "POST" })
  .inputValidator((data) => invitationCredentials.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const proof = randomInvitationToken();
    const { data: valid, error } = await supabaseAdmin.rpc("verify_invitation_code", {
      p_token: data.code,
      p_email: data.email,
      p_code_hash: await hashInvitationSecret(`${data.code}:${data.verificationCode}`),
      p_proof_hash: await hashInvitationSecret(proof),
    });
    if (error || !valid) throw new Error("Correo o código incorrectos, o invitación bloqueada/caducada. Tras 5 errores, pide una nueva invitación.");
    return { proof };
  });

/**
 * Crea la cuenta en el momento en que la persona invitada elige su contraseña,
 * con el perfil, nombre y permisos que se guardaron en la invitación.
 * Antes de esto no existe ninguna cuenta.
 */
export const activateInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => invitationActivation.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim();

    const { data: invites, error } = await supabaseAdmin
      .from("patient_invites")
      .select("*")
      .eq("code", code);
    if (error) throw new Error(error.message);
    if (!invites || invites.length === 0) throw new Error("La invitación no existe.");

    const first = invites[0];
    if (!first) throw new Error("La invitación no existe.");
    if (invites.every((i) => i.accepted_at)) throw new Error("Esa invitación ya se ha utilizado.");
    if (new Date(first.expires_at).getTime() < Date.now())
      throw new Error("La invitación ha caducado. Pide una nueva.");

    const email = (first.email ?? "").toLowerCase();
    if (!email) throw new Error("La invitación no tiene correo.");

    const { data: verified, error: verificationError } = await supabaseAdmin.rpc("consume_invitation_verification", {
      p_token: code,
      p_proof_hash: await hashInvitationSecret(data.proof),
    });
    if (verificationError || !verified) throw new Error("Valida de nuevo el correo y el código antes de establecer la contraseña.");

    try {
    const metadata = {
      full_name: first.full_name ?? null,
      surname: first.surname ?? null,
      role: first.role,
      relation: first.relation,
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

    if (!userId) throw new Error("No se pudo preparar la cuenta.");
    const { data: existingProfile } = await supabaseAdmin.from("profiles").select("id").eq("id", userId).maybeSingle();
    // Existing accounts retain their identity and global profile; the invitation role is per patient.
    if (!existingProfile) {
      const { error: profileError } = await supabaseAdmin.from("profiles").insert({
        id: userId, email, full_name: first.full_name, surname: first.surname, role: first.role, relation: first.relation,
      });
      if (profileError) throw new Error(profileError.message);
    }
    const { data: count, error: accessError } = await supabaseAdmin.rpc("complete_verified_invitation", { p_token: code, p_user_id: userId });
    if (accessError) throw new Error(accessError.message);
    return { email, people: count ?? 0 };
    } catch (error) {
      // A failed activation permits a fresh code check, but never reuses its proof.
      await supabaseAdmin.from("invitation_verifications").update({ activation_started_at: null }).eq("token", code);
      throw error;
    }
  });

export const peekInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ code: invitationToken }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invites } = await supabaseAdmin
      .from("patient_invites")
      .select("can_write, accepted_at, expires_at, email, full_name, surname, patients(first_name)")
      .eq("code", data.code.trim());
    if (!invites || invites.length === 0) return null;
    const first = invites[0];
    if (!first) throw new Error("La invitación no existe.");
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
