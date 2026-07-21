import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthNavButton } from "@/components/auth-nav-button";
import { IconLoop } from "@/components/icons";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/_authenticated/berichten")({
  component: InboxPage,
  head: () => ({ meta: [{ title: "Berichten — LocalLoop" }] }),
});

type ConvRow = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  last_message_at: string;
  listing: { title: string; images: string[] } | null;
  buyer: { display_name: string; avatar_url: string | null } | null;
  seller: { display_name: string; avatar_url: string | null } | null;
};

function InboxPage() {
  const { user } = useSession();

  const { data: conversations = [], isLoading, refetch } = useQuery({
    queryKey: ["conversations", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select(
          "id,listing_id,buyer_id,seller_id,last_message_at," +
            "listing:listings(title,images)," +
            "buyer:profiles!conversations_buyer_id_fkey(display_name,avatar_url)," +
            "seller:profiles!conversations_seller_id_fkey(display_name,avatar_url)"
        )
        .order("last_message_at", { ascending: false });
      if (error) throw error;
      return data as unknown as ConvRow[];
    },
  });

  useEffect(() => {
    if (!user?.id) return;
    const ch = supabase
      .channel("inbox-" + user.id)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        () => refetch()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user?.id, refetch]);

  return (
    <div className="min-h-screen bg-paper-grain">
      <InboxNav />
      <main className="mx-auto max-w-3xl px-5 py-8">
        <h1 className="font-serif text-3xl text-foreground">Berichten</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Al je gesprekken met buren over klusjes en verhuur.
        </p>

        <div className="mt-6 space-y-2">
          {isLoading ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Laden…
            </div>
          ) : conversations.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/60 p-10 text-center">
              <p className="font-serif text-xl">Nog geen gesprekken</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Reageer op een advertentie in de{" "}
                <Link to="/buurt" className="text-primary underline underline-offset-2">
                  buurt
                </Link>{" "}
                om te starten.
              </p>
            </div>
          ) : (
            conversations.map((c) => {
              const iAmBuyer = c.buyer_id === user?.id;
              const other = iAmBuyer ? c.seller : c.buyer;
              const cover = c.listing?.images?.[0];
              return (
                <Link
                  key={c.id}
                  to="/berichten/$id"
                  params={{ id: c.id }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition hover:border-primary/40"
                >
                  <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl bg-muted">
                    {cover ? (
                      <img
                        src={cover}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-foreground">
                      {other?.display_name ?? "Buur"}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {c.listing?.title ?? "Advertentie"}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatWhen(c.last_message_at)}
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "nu";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} u`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days} d`;
  return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}

function InboxNav() {
  return (
    <nav className="sticky top-0 z-30 border-b border-border bg-paper-cream/85 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
        <Link to="/" className="inline-flex items-center gap-2 font-serif text-lg">
          <IconLoop size={22} className="text-primary" />
          LocalLoop
        </Link>
        <AuthNavButton />
      </div>
    </nav>
  );
}
