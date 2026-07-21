import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSession } from "@/hooks/use-session";
import {
  useNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  type Notification,
} from "@/hooks/use-notifications";
import { supabase } from "@/integrations/supabase/client";
import { IconBell } from "@/components/icons";

export const Route = createFileRoute("/_authenticated/notificaties")({
  component: NotificationsPage,
  head: () => ({
    meta: [
      { title: "Notificaties — LocalLoop" },
      {
        name: "description",
        content: "Al je meldingen van berichten, reviews en activiteit in je buurt.",
      },
    ],
  }),
});

function fmt(iso: string) {
  return new Date(iso).toLocaleString("nl-NL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function NotificationsPage() {
  const { user } = useSession();
  const { data, isLoading, refetch } = useNotifications(100);
  const navigate = useNavigate();

  async function handleOpen(n: Notification) {
    if (!n.read_at) await markNotificationRead(n.id);
    if (n.link) navigate({ to: n.link });
  }

  async function handleDelete(id: string) {
    await supabase.from("notifications").delete().eq("id", id);
    refetch();
  }

  async function handleMarkAll() {
    if (user) {
      await markAllNotificationsRead(user.id);
      refetch();
    }
  }

  const unreadCount = (data ?? []).filter((n) => !n.read_at).length;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <nav className="mb-6 text-sm">
        <Link to="/" className="text-muted-foreground hover:text-foreground">
          ← Terug
        </Link>
      </nav>

      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-foreground sm:text-4xl">
            Notificaties
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {unreadCount > 0
              ? `${unreadCount} ongelezen`
              : "Je bent bij"}
          </p>
        </div>
        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={handleMarkAll}
            className="text-sm text-muted-foreground transition hover:text-foreground"
          >
            Alles gelezen markeren
          </button>
        ) : null}
      </header>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Laden…</p>
      ) : !data || data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <IconBell size={28} className="mx-auto text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            Nog geen notificaties. Zodra er een bericht of review binnenkomt,
            zie je het hier.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {data.map((n) => (
            <li key={n.id} className="flex items-start gap-3 px-4 py-3.5">
              <span
                aria-hidden
                className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
                  !n.read_at ? "bg-terracotta" : "bg-transparent"
                }`}
              />
              <button
                type="button"
                onClick={() => handleOpen(n)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block text-sm font-medium text-foreground">
                  {n.title}
                </span>
                {n.body ? (
                  <span className="mt-0.5 block whitespace-pre-line text-sm text-muted-foreground">
                    {n.body}
                  </span>
                ) : null}
                <span className="mt-1 block text-[11px] uppercase tracking-wide text-muted-foreground">
                  {fmt(n.created_at)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(n.id)}
                aria-label="Verwijder notificatie"
                className="shrink-0 rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
