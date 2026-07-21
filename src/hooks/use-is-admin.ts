import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";

// Cheap client-side check for nav visibility only — every admin server
// function re-verifies the role itself, so this never guards real access.
export function useIsAdmin() {
  const { user } = useSession();
  const { data } = useQuery({
    queryKey: ["my-admin-roles", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .in("role", ["admin", "moderator"]);
      if (error) return [];
      return data ?? [];
    },
  });
  return (data?.length ?? 0) > 0;
}
