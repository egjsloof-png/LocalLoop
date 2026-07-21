import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";

/**
 * Realtime count of messages that were sent to the current user
 * (not by them) and are still unread. Used for the inbox badge.
 */
export function useUnreadCount() {
  const { user } = useSession();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["unread-messages", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .is("read_at", null)
        .neq("sender_id", user!.id);
      if (error) throw error;
      return count ?? 0;
    },
  });

  useEffect(() => {
    if (!user?.id) return;
    const ch = supabase
      .channel("unread-" + user.id)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        () => qc.invalidateQueries({ queryKey: ["unread-messages", user.id] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user?.id, qc]);

  return query.data ?? 0;
}
