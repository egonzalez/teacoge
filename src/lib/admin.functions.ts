import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AdminUser = {
  id: string;
  name: string;
  email: string | null;
  role: string;
  createdAt: string;
  patients: string[];
};

export type AdminPatient = {
  id: string;
  name: string;
  birthDate: string | null;
  ownerName: string;
  people: string[];
  createdAt: string;
};

export const listAllUsersAndPatients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: adminRow } = await context.supabase
      .from("user_roles")
      .select("id")
      .eq("user_id", context.userId)
      .eq("role", "ADMIN")
      .maybeSingle();
    if (!adminRow) throw new Error("Solo los administradores pueden ver esta pantalla.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [profiles, patients, access, authUsers] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, full_name, surname, email, role, created_at"),
      supabaseAdmin.from("patients").select("id, first_name, birth_date, created_by, created_at"),
      supabaseAdmin.from("patient_access").select("patient_id, user_id, can_write"),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);
    for (const res of [profiles, patients, access]) if (res.error) throw new Error(res.error.message);

    const name = (p: { full_name: string | null; surname: string | null; email: string | null }) =>
      [p.full_name, p.surname].filter(Boolean).join(" ").trim() || p.email || "Sin nombre";

    const profileById = new Map((profiles.data ?? []).map((p) => [p.id, p]));
    const patientById = new Map((patients.data ?? []).map((p) => [p.id, p]));

    type Row = {
      id: string;
      full_name: string | null;
      surname: string | null;
      email: string | null;
      role: string;
      created_at: string;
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
      });
    }

    const users: AdminUser[] = [...rows.values()].map((p) => ({
      id: p.id,
      name: name(p),
      email: p.email,
      role: p.role,
      createdAt: p.created_at,
      patients: (access.data ?? [])
        .filter((a) => a.user_id === p.id)
        .map(
          (a) =>
            `${patientById.get(a.patient_id)?.first_name ?? "Persona"} (${a.can_write ? "edición" : "ver"})`,
        ),
    }));

    const list: AdminPatient[] = (patients.data ?? []).map((p) => {
      const owner = profileById.get(p.created_by);
      return {
        id: p.id,
        name: p.first_name,
        birthDate: p.birth_date,
        ownerName: owner ? name(owner) : "Sin propietario",
        people: (access.data ?? [])
          .filter((a) => a.patient_id === p.id)
          .map((a) => {
            const profile = profileById.get(a.user_id);
            return `${profile ? name(profile) : "Usuario"} (${a.can_write ? "edición" : "ver"})`;
          }),
        createdAt: p.created_at,
      };
    });

    return { users, patients: list };
  });
