import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Guards against getUser() hanging forever (e.g. a stalled OAuth redirect
// handoff), which would otherwise leave the route transition stuck loading.
const AUTH_CHECK_TIMEOUT_MS = 10_000;

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), AUTH_CHECK_TIMEOUT_MS),
    );
    const result = await Promise.race([
      supabase.auth.getUser().then(({ data, error }) => (error ? null : data.user)),
      timeout,
    ]);
    if (!result) {
      throw redirect({
        to: "/auth",
        search: { redirect: location.href, mode: "in" },
      });
    }
    return { user: result };
  },
  component: () => <Outlet />,
});
