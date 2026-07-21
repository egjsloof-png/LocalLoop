import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// Guards against getSession() hanging forever (e.g. a stalled OAuth
// redirect handoff), which would otherwise leave "Laden…" screens stuck.
const SESSION_TIMEOUT_MS = 10_000;

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let settled = false;
    const settle = (s: Session | null) => {
      if (settled) return;
      settled = true;
      setSession(s);
      setUser(s?.user ?? null);
      setLoading(false);
    };

    // Listener first, then initial fetch (prevents missed events)
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      settled = true;
      setLoading(false);
    });

    const timer = setTimeout(() => settle(null), SESSION_TIMEOUT_MS);
    supabase.auth.getSession().then(({ data }) => {
      clearTimeout(timer);
      settle(data.session);
    });

    return () => {
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  return { session, user, loading };
}
