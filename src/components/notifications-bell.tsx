import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/hooks/use-session";
import {
  useNotifications,
  useUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  type Notification,
} from "@/hooks/use-notifications";
import { IconBell } from "@/components/icons";

function timeAgo(iso: string) {
  const d = new Date(iso).getTime();
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 60) return "net nu";
  if (s < 3600) return Math.floor(s / 60) + " min";
  if (s < 86400) return Math.floor(s / 3600) + " u";
  return Math.floor(s / 86400) + " d";
}

export function NotificationsBell() {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const unread = useUnreadNotificationCount();
  const { data: notifications } = useNotifications(20);
  const navigate = useNavigate();
  const promptedRef = useRef(false);

  // Ask for browser Notification permission once, after first unread arrives.
  useEffect(() => {
    if (!user || promptedRef.current) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;
    if (unread === 0) return;
    promptedRef.current = true;
    // Delay so it doesn't feel aggressive.
    const t = setTimeout(() => {
      Notification.requestPermission().catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [user, unread]);

  if (!user) return null;

  async function handleClick(n: Notification) {
    setOpen(false);
    if (!n.read_at) await markNotificationRead(n.id);
    if (n.link) navigate({ to: n.link });
  }

  async function handleMarkAll() {
    if (user) await markAllNotificationsRead(user.id);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notificaties${unread > 0 ? ` (${unread} ongelezen)` : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:border-primary/40"
      >
        <IconBell size={16} filled={unread > 0} />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-card bg-terracotta px-1 text-[9px] font-bold leading-none text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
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
            className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-soft"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <span className="text-sm font-semibold text-foreground">
                Notificaties
              </span>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="text-xs text-muted-foreground transition hover:text-foreground"
                >
                  Alles gelezen
                </button>
              ) : null}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {!notifications || notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  Nog geen notificaties.
                </p>
              ) : (
                notifications.slice(0, 8).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleClick(n)}
                    className={`flex w-full items-start gap-3 border-b border-border/60 px-4 py-3 text-left transition last:border-b-0 hover:bg-muted ${
                      !n.read_at ? "bg-primary/[0.03]" : ""
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        !n.read_at ? "bg-terracotta" : "bg-transparent"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">
                        {n.title}
                      </span>
                      {n.body ? (
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {n.body}
                        </span>
                      ) : null}
                      <span className="mt-1 block text-[10px] uppercase tracking-wide text-muted-foreground">
                        {timeAgo(n.created_at)}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>

            <Link
              to="/notificaties"
              onClick={() => setOpen(false)}
              className="block border-t border-border px-4 py-2.5 text-center text-xs font-medium text-foreground transition hover:bg-muted"
            >
              Alle notificaties bekijken
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
