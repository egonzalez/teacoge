import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { isParentProfile } from "@/lib/parentAccess";

export function useIsAdmin(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["role", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId ?? "");
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => r.role as string);
    },
  });

  const roles = query.data ?? [];
  const isAdmin = roles.includes("ADMIN");
  const isLimitedAdmin = roles.includes("ADMIN_LIMITED");

  return {
    isAdmin,
    isLimitedAdmin,
    /** Puede abrir el panel de administración (completo o limitado). */
    canOpenAdminPanel: isAdmin || isLimitedAdmin,
    loading: query.isLoading,
  };
}


function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["profile-role", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("role, relation, avatar_path, full_name, surname")
        .eq("id", userId ?? "")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
  });
}

export function useIsGuardian(userId: string | undefined) {
  const query = useProfile(userId);
  return { isGuardian: isParentProfile(query.data?.role, query.data?.relation), loading: query.isLoading };
}

/** Rol y vínculo (Madre, Padre, Especialista, Educador/a). */
export function useProfileIdentity(userId: string | undefined) {
  const query = useProfile(userId);
  const row = query.data as
    | { full_name?: string | null; surname?: string | null; relation?: string | null; avatar_path?: string | null }
    | null;
  return {
    role: query.data?.role ?? null,
    relation: row?.relation ?? null,
    avatarPath: row?.avatar_path ?? null,
    fullName: [row?.full_name, row?.surname].filter(Boolean).join(" ").trim() || null,
    loading: query.isLoading,
  };
}

/** Permiso de edición sobre una persona concreta (creador, administrador o acceso de Edición). */
export function useCanWritePatient(
  patientId: string | undefined,
  userId: string | undefined,
  createdBy?: string | null,
) {
  const { isAdmin } = useIsAdmin(userId);
  const query = useQuery({
    queryKey: ["can-write", patientId, userId],
    enabled: Boolean(patientId && userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patient_access")
        .select("can_write")
        .eq("patient_id", patientId ?? "")
        .eq("user_id", userId ?? "")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return Boolean(data?.can_write);
    },
  });
  const isOwner = Boolean(createdBy && userId && createdBy === userId);
  return {
    canWrite: isAdmin || isOwner || Boolean(query.data),
    loading: query.isLoading,
  };
}
