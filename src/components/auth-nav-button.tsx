import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useSession } from "@/hooks/use-session";
import { useUnreadCount } from "@/hooks/use-unread-count";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { supabase } from "@/integrations/supabase/client";
import { IconUser } from "@/components/icons";
import { NotificationsBell } from "@/components/notifications-bell";



/**
 * Session-aware nav affordance.
 * - Signed out: "Inloggen" link
 * - Signed in: dropdown with "Mijn LocalLoop", "Plaats advertentie", "Uitloggen"
 */
export function AuthNavButton() {
  const { user, loading } = useSession();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const router = useRouter();
  const qc = useQueryClient();
  const unread = useUnreadCount();
  const isAdmin = useIsAdmin();


  if (loading) {
    return <div className="h-9 w-24 animate-pulse rounded-full bg-muted" />;
  }

  if (!user) {
    return (
      <Link
        to="/auth"
        className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/40"
      >
        Inloggen
      </Link>
    );
  }

  const initial = (user.user_metadata?.display_name || user.email || "?")
    .toString()
    .slice(0, 1)
    .toUpperCase();

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    router.invalidate();
    navigate({ to: "/", replace: true });
  }

  return (
    <div className="flex items-center gap-2">
      <NotificationsBell />
      <div className="relative">
      <button

        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-2 py-1.5 pr-3 text-sm font-medium text-foreground transition hover:border-primary/40"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="relative inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold">
          {initial}
          {unread > 0 ? (
            <span
              aria-label={`${unread} ongelezen`}
              className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-card bg-terracotta px-1 text-[9px] font-bold leading-none text-primary-foreground"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </span>
        <span className="hidden sm:inline">Mijn LocalLoop</span>
      </button>
      {open ? (

        <>
          <button
            type="button"
            aria-hidden
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-card shadow-soft"
          >
            <MenuLink to="/mijn" onClick={() => setOpen(false)}>
              <IconUser size={14} /> Mijn advertenties
            </MenuLink>
            <MenuLink to="/berichten" onClick={() => setOpen(false)}>
              <span className="flex flex-1 items-center justify-between">
                <span>Berichten</span>
                {unread > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-terracotta px-1.5 text-[10px] font-bold text-primary-foreground">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </span>
            </MenuLink>
            <MenuLink to="/favorieten" onClick={() => setOpen(false)}>
              Favorieten
            </MenuLink>
            <MenuLink to="/notificaties" onClick={() => setOpen(false)}>
              Notificaties
            </MenuLink>
            <MenuLink to="/profiel" onClick={() => setOpen(false)}>
              Profiel
            </MenuLink>
            <MenuLink to="/plaatsen" onClick={() => setOpen(false)}>
              + Plaats advertentie
            </MenuLink>
            {isAdmin ? (
              <MenuLink to="/admin" onClick={() => setOpen(false)}>
                Admin
              </MenuLink>
            ) : null}

            <div className="my-1 border-t border-border" />
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-foreground transition hover:bg-muted"
            >
              Uitloggen
            </button>
          </div>
        </>
      ) : null}
      </div>
    </div>
  );
}


function MenuLink({
  to,
  onClick,
  children,
}: {
  to:
    | "/mijn"
    | "/plaatsen"
    | "/berichten"
    | "/favorieten"
    | "/profiel"
    | "/notificaties"
    | "/admin";
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground transition hover:bg-muted"
    >
      {children}
    </Link>
  );
}
