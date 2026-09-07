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
        .eq("user_id", userId!);
      if (error) throw new Error(error.message);
      return (data ?? []).some((r) => r.role === "ADMIN");
    },
  });

  return { isAdmin: query.data === true, loading: query.isLoading };
}

export function useIsGuardian(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["profile-role", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data?.role ?? null;
    },
  });

  return { isGuardian: query.data === "FAMILY", loading: query.isLoading };
}
