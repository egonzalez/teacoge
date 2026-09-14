import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AdminUser = {
  id: string;
  name: string;
  displayName: string;
  email: string | null;
  role: string;
  createdAt: string;
  patients: string[];
  isAdmin: boolean;
  isActive: boolean;
  pendingInvite: boolean;
};

export type AdminPatient = {
  id: string;
  name: string;
  displayName: string;
  birthDate: string | null;
  ownerName: string;
  people: string[];
  createdAt: string;
  /** true cuando solo se pueden ver el nombre y la fecha de nacimiento. */
  restricted: boolean;
};

type Scope = "ADMIN" | "LIMITED";

async function adminScope(context: { supabase: any; userId: string }): Promise<Scope> {
  const { data } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId);
  const roles = (data ?? []).map((r: { role: string }) => r.role);
  if (roles.includes("ADMIN")) return "ADMIN";
  if (roles.includes("ADMIN_LIMITED")) return "LIMITED";
  throw new Error("Solo los administradores pueden ver esta pantalla.");
}

export const listAllUsersAndPatients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await adminScope(context as unknown as { supabase: any; userId: string });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [profiles, patients, access, authUsers, platformRoles, pendingInvites] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, full_name, surname, email, role, created_at, activated_at"),
      supabaseAdmin.from("patients").select("id, first_name, birth_date, created_by, created_at"),
      supabaseAdmin.from("patient_access").select("patient_id, user_id, can_write"),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabaseAdmin.from("user_roles").select("user_id, role").eq("role", "ADMIN"),
      supabaseAdmin
        .from("patient_invites")
        .select("email")
        .is("accepted_at", null)
        .gt("expires_at", new Date().toISOString()),
    ]);
    for (const res of [profiles, patients, access, platformRoles]) if (res.error) throw new Error(res.error.message);


    const name = (p: { full_name: string | null; surname: string | null; email: string | null }) =>
      [p.full_name, p.surname].filter(Boolean).join(" ").trim() || p.email || "Sin nombre";
    const surnameFirst = (p: { full_name: string | null; surname: string | null; email: string | null }) => {
      if (p.surname && p.full_name) return `${p.surname}, ${p.full_name}`;
      if (p.surname) return p.surname;
      return p.full_name || p.email || "Sin nombre";
    };
    const patientDisplay = (first_name: string) => {
      const trimmed = (first_name ?? "").trim();
      const idx = trimmed.indexOf(" ");
      if (idx >= 0) return `${trimmed.slice(idx + 1)}, ${trimmed.slice(0, idx)}`;
      return trimmed || "Sin nombre";
    };

    const profileById = new Map((profiles.data ?? []).map((p) => [p.id, p]));
    const patientById = new Map((patients.data ?? []).map((p) => [p.id, p]));

    type Row = {
      id: string;
      full_name: string | null;
      surname: string | null;
      email: string | null;
      role: string;
      created_at: string;
      activated_at: string | null;
    };

    const rows = new Map<string, Row>((profiles.data ?? []).map((p) => [p.id, p as Row]));
    for (const u of authUsers.data?.users ?? []) {
      const meta = (u.user_metadata ?? {}) as { full_name?: string; surname?: string; role?: string };
      const existing = rows.get(u.id);
      if (existing) {
        if (!existing.email) existing.email = u.email ?? null;
        continue;
      }
      rows.set(u.id, {
        id: u.id,
        full_name: meta.full_name ?? null,
        surname: meta.surname ?? null,
        email: u.email ?? null,
        role: meta.role ?? (u.email_confirmed_at ? "FAMILY" : "Invitación pendiente"),
        created_at: u.created_at,
        activated_at: u.last_sign_in_at ?? null,
      });
    }

    const pendingEmails = new Set(
      (pendingInvites.data ?? []).map((invite) => (invite.email ?? "").toLowerCase()).filter(Boolean),
    );

    const myPatientIds = new Set(
      (patients.data ?? []).filter((p) => p.created_by === context.userId).map((p) => p.id),
    );

    const userRows = [...rows.values()].sort(
      (a, b) =>
        (a.surname ?? "").localeCompare(b.surname ?? "", "es") ||
        (a.full_name ?? "").localeCompare(b.full_name ?? "", "es"),
    );
    const users: AdminUser[] = userRows.map((p) => ({
      id: p.id,
      name: name(p),
      displayName: surnameFirst(p),
      email: p.email,
      role: p.role,
      createdAt: p.created_at,
      patients: (access.data ?? [])
        .filter((a) => a.user_id === p.id)
        .map(
          (a) =>
            `${patientDisplay(patientById.get(a.patient_id)?.first_name ?? "Persona")} (${a.can_write ? "edición" : "ver"})`,
        ),
      isAdmin: (platformRoles.data ?? []).some((r) => r.user_id === p.id),
      isActive: Boolean(p.activated_at),
      pendingInvite: Boolean(p.email && pendingEmails.has(p.email.toLowerCase())),
    }));


    const patientSortKey = (full: string) => {
      const trimmed = (full ?? "").trim();
      const idx = trimmed.indexOf(" ");
      const surname = idx >= 0 ? trimmed.slice(idx + 1) : "";
      const given = idx >= 0 ? trimmed.slice(0, idx) : trimmed;
      return { surname, given };
    };
    const patientRows = (patients.data ?? [])
      .slice()
      .sort((a, b) => {
        const ka = patientSortKey(a.first_name);
        const kb = patientSortKey(b.first_name);
        return ka.surname.localeCompare(kb.surname, "es") || ka.given.localeCompare(kb.given, "es");
      });
    const list: AdminPatient[] = patientRows.map((p) => {
      const owner = profileById.get(p.created_by);
      const restricted = scope === "LIMITED" && !myPatientIds.has(p.id);
      if (restricted) {
        return {
          id: p.id,
          name: p.first_name,
          displayName: patientDisplay(p.first_name),
          birthDate: p.birth_date,
          ownerName: owner ? surnameFirst(owner) : "Sin propietario",
          people: [],
          createdAt: p.created_at,
          restricted: true,
        };
      }

      return {
        id: p.id,
        name: p.first_name,
        displayName: patientDisplay(p.first_name),
        birthDate: p.birth_date,
        ownerName: owner ? surnameFirst(owner) : "Sin propietario",
        people: (access.data ?? [])
          .filter((a) => a.patient_id === p.id)
          .map((a) => {
            const profile = profileById.get(a.user_id);
            return `${profile ? surnameFirst(profile) : "Usuario"} (${a.can_write ? "edición" : "ver"})`;
          }),
        createdAt: p.created_at,
        restricted: false,
      };
    });

    return { users, patients: list, scope };
  });


type Ctx = { supabase: any; userId: string };




const fullName = (p: { full_name: string | null; surname: string | null; email: string | null }) =>
  [p.full_name, p.surname].filter(Boolean).join(" ").trim() || p.email || "Sin nombre";

const surnameFirst = (p: { full_name: string | null; surname: string | null; email: string | null }) => {
  if (p.surname && p.full_name) return `${p.surname}, ${p.full_name}`;
  if (p.surname) return p.surname;
  return p.full_name || p.email || "Sin nombre";
};

export type AdminUserPatient = {
  patientId: string;
  patientName: string;
  hasAccess: boolean;
  canWrite: boolean;
  isOwner: boolean;
  others: { userId: string; name: string; canWrite: boolean; isOwner: boolean }[];
};

export type AdminUserDetail = {
  id: string;
  fullName: string;
  surname: string;
  email: string | null;
  role: string;
  patients: AdminUserPatient[];
  isAdmin: boolean;
  /** Los administradores pueden editar y eliminar cuentas. */
  canManageUser: boolean;
  isActive: boolean;
};

export const getAdminUserDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => {
    const id = (data as { userId?: unknown }).userId;
    if (typeof id !== "string" || !id) throw new Error("Falta el usuario");
    return { userId: id };
  })
  .handler(async ({ data, context }): Promise<AdminUserDetail> => {
    await adminScope(context as unknown as { supabase: any; userId: string });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [profile, profiles, patients, access, authUser, platformRole] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id, full_name, surname, email, role, activated_at")
        .eq("id", data.userId)
        .maybeSingle(),
      supabaseAdmin.from("profiles").select("id, full_name, surname, email"),
      supabaseAdmin.from("patients").select("id, first_name, created_by"),
      supabaseAdmin.from("patient_access").select("patient_id, user_id, can_write"),
      supabaseAdmin.auth.admin.getUserById(data.userId),
      supabaseAdmin.from("user_roles").select("id").eq("user_id", data.userId).eq("role", "ADMIN").maybeSingle(),
    ]);

    const byId = new Map((profiles.data ?? []).map((p) => [p.id, p]));
    const rows = access.data ?? [];
    const list: AdminUserPatient[] = (patients.data ?? []).map((p) => {


      const mine = rows.find((a) => a.patient_id === p.id && a.user_id === data.userId);
      return {
        patientId: p.id,
        patientName: p.first_name,
        hasAccess: Boolean(mine),
        canWrite: mine?.can_write ?? false,
        isOwner: p.created_by === data.userId,
        others: rows
          .filter((a) => a.patient_id === p.id)
          .map((a) => {
            const prof = byId.get(a.user_id);
            return {
              userId: a.user_id,
              name: prof ? surnameFirst(prof) : "Usuario",
              canWrite: a.can_write,
              isOwner: p.created_by === a.user_id,
            };
          }),
      };
    });

    list.sort((a, b) => Number(b.hasAccess) - Number(a.hasAccess) || a.patientName.localeCompare(b.patientName));

    const meta = (authUser.data?.user?.user_metadata ?? {}) as { full_name?: string; surname?: string };
    return {
      id: data.userId,
      fullName: profile.data?.full_name ?? meta.full_name ?? "",
      surname: profile.data?.surname ?? meta.surname ?? "",
      email: profile.data?.email ?? authUser.data?.user?.email ?? null,
      role: profile.data?.role ?? "FAMILY",
      patients: list,
      isAdmin: Boolean(platformRole.data),
      canManageUser: true,
      isActive: Boolean(profile.data?.activated_at),
    };
  });

export const adminUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => data as { userId: string; fullName: string; surname: string; role: string; isAdmin: boolean })
  .handler(async ({ data, context }) => {
    await adminScope(context as unknown as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const authUser = await supabaseAdmin.auth.admin.getUserById(data.userId);
    const { error } = await supabaseAdmin
      .from("profiles")
      .upsert(
        {
          id: data.userId,
          email: authUser.data?.user?.email ?? null,
          full_name: data.fullName.trim() || null,
          surname: data.surname.trim() || null,
          role: data.role as "FAMILY" | "THERAPIST" | "EDUCATOR" | "SUPPORT" | "PATIENT_TEA" | "ADMIN",
        },
        { onConflict: "id" },
      );
    if (error) throw new Error(error.message);
    await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      user_metadata: {
        ...(authUser.data?.user?.user_metadata ?? {}),
        full_name: data.fullName.trim(),
        surname: data.surname.trim(),
      },
    });

    if (data.isAdmin) {
      const { error: roleError } = await supabaseAdmin.from("user_roles").upsert(
        { user_id: data.userId, role: "ADMIN" },
        { onConflict: "user_id,role" },
      );
      if (roleError) throw new Error(roleError.message);
    } else if (data.userId !== context.userId) {
      const { error: roleError } = await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId).eq("role", "ADMIN");
      if (roleError) throw new Error(roleError.message);
    }
    return { ok: true };
  });

export const adminSetUserAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data) => data as { userId: string; patientId: string; level: "none" | "read" | "write" },
  )
  .handler(async ({ data, context }) => {
    await adminScope(context as unknown as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");



    if (data.level === "none") {
      const { data: patient } = await supabaseAdmin
        .from("patients")
        .select("created_by")
        .eq("id", data.patientId)
        .maybeSingle();
      if (patient?.created_by === data.userId)
        throw new Error("No se puede quitar el acceso de quien creó a esa persona.");
      const { error } = await supabaseAdmin
        .from("patient_access")
        .delete()
        .eq("patient_id", data.patientId)
        .eq("user_id", data.userId);
      if (error) throw new Error(error.message);
      return { ok: true };
    }

    const { error } = await supabaseAdmin.from("patient_access").upsert(
      {
        patient_id: data.patientId,
        user_id: data.userId,
        can_read: true,
        can_write: data.level === "write",
        can_view_analytics: false,
      },
      { onConflict: "patient_id,user_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => data as { userId: string })
  .handler(async ({ data, context }) => {
    await adminScope(context as unknown as Ctx);
    if (data.userId === context.userId) throw new Error("No puedes eliminar tu propia cuenta.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: owned } = await supabaseAdmin
      .from("patients")
      .select("id")
      .eq("created_by", data.userId);
    // Elimina primero las personas creadas por esta cuenta y todos sus datos.
    for (const p of owned ?? []) {
      const tables = [
        "patient_access",
        "patient_invites",
        "abc_events",
        "sphincter_logs",
        "meal_logs",
        "sleep_logs",
        "medication_logs",
        "medication_plan",
        "period_logs",
        "wellbeing_logs",
      ] as const;
      for (const table of tables) {
        const { error } = await supabaseAdmin.from(table).delete().eq("patient_id", p.id);
        if (error) throw new Error(error.message);
      }
      const { error } = await supabaseAdmin.from("patients").delete().eq("id", p.id);
      if (error) throw new Error(error.message);
    }
    await supabaseAdmin.from("patient_access").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("patient_invites").delete().eq("created_by", data.userId);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Datos de identidad de una persona editables desde el panel. */
export const adminUpdatePatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data) => data as { patientId: string; name: string; surname: string; birthDate: string | null },
  )
  .handler(async ({ data, context }) => {
    await adminScope(context as unknown as Ctx);
    const first = `${data.name.trim()} ${data.surname.trim()}`.trim();
    if (!first) throw new Error("Indica el nombre y los apellidos.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("patients")
      .update({ first_name: first, birth_date: data.birthDate || null })
      .eq("id", data.patientId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Elimina una persona y todos sus datos. Disponible para ADMIN y ADMIN_LIMITED. */
export const adminDeletePatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => {
    const id = (data as { patientId?: unknown }).patientId;
    if (typeof id !== "string" || !id) throw new Error("Falta la persona");
    return { patientId: id };
  })
  .handler(async ({ data, context }) => {
    await adminScope(context as unknown as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const tables = [
      "patient_access",
      "patient_invites",
      "abc_events",
      "sphincter_logs",
      "meal_logs",
      "sleep_logs",
      "medication_logs",
      "medication_plan",
      "period_logs",
      "wellbeing_logs",
    ] as const;
    for (const table of tables) {
      const { error } = await supabaseAdmin.from(table).delete().eq("patient_id", data.patientId);
      if (error) throw new Error(error.message);
    }
    const { error } = await supabaseAdmin.from("patients").delete().eq("id", data.patientId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
