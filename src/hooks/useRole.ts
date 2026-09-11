import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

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
        .select("role, relation, avatar_path")
        .eq("id", userId ?? "")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
  });
}

export function useIsGuardian(userId: string | undefined) {
  const query = useProfile(userId);
  return { isGuardian: query.data?.role === "FAMILY", loading: query.isLoading };
}

/** Rol y vínculo (Madre, Padre, Tutor/a, Especialista, Educador/a). */
export function useProfileIdentity(userId: string | undefined) {
  const query = useProfile(userId);
  return {
    role: query.data?.role ?? null,
    relation: (query.data as { relation?: string | null } | null)?.relation ?? null,
    avatarPath: (query.data as { avatar_path?: string | null } | null)?.avatar_path ?? null,
    loading: query.isLoading,
  };
}
