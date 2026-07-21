import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AuthNavButton } from "@/components/auth-nav-button";
import { FavoriteButton } from "@/components/favorite-button";
import {
  IconLoop,
  IconWrench,
  IconLadder,
  IconLeaf,
} from "@/components/icons";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/_authenticated/favorieten")({
  component: FavoritesPage,
  head: () => ({ meta: [{ title: "Favorieten — LocalLoop" }] }),
});

type FavListing = {
  id: string;
  type: "klus" | "verhuur";
  title: string;
  description: string;
  postcode_area: string | null;
  neighborhood: string | null;
  images: string[];
  price_cents: number | null;
  price_unit: string;
  status: string;
};

function FavoritesPage() {
  const { user } = useSession();

  const { data: listings = [], isLoading } = useQuery({
    queryKey: ["favorite-listings", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("favorites")
        .select(
          "created_at, listing:listings(id,type,title,description,postcode_area,neighborhood,images,price_cents,price_unit,status)"
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? [])
        .map((r) => r.listing as unknown as FavListing | null)
        .filter((l): l is FavListing => !!l);
    },
  });

  return (
    <div className="min-h-screen bg-paper-grain">
      <nav className="sticky top-0 z-30 border-b border-border bg-paper-cream/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Link to="/" className="inline-flex items-center gap-2 font-serif text-lg">
            <IconLoop size={22} className="text-primary" />
            LocalLoop
          </Link>
          <AuthNavButton />
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-5 py-8">
        <h1 className="font-serif text-3xl text-foreground">Favorieten</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Advertenties die je hebt opgeslagen om later terug te vinden.
        </p>

        <div className="mt-6">
          {isLoading ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Laden…
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/60 p-10 text-center">
              <p className="font-serif text-xl">Nog geen favorieten</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Tik op het hartje bij een advertentie in de{" "}
                <Link to="/buurt" className="text-primary underline underline-offset-2">
                  buurt
                </Link>{" "}
                om hem hier te bewaren.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((l) => {
                const isKlus = l.type === "klus";
                const cover = l.images?.[0];
                return (
                  <div key={l.id} className="relative">
                    <FavoriteButton listingId={l.id} />
                    <Link
                      to="/advertentie/$id"
                      params={{ id: l.id }}
                      className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40"
                    >
                      {cover ? (
                        <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                          <img
                            src={cover}
                            alt={l.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                          />
                        </div>
                      ) : null}
                      <div className="flex flex-1 flex-col p-5">
                        <div className="mb-3 flex items-center justify-between">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                              isKlus
                                ? "bg-primary/10 text-primary"
                                : "bg-secondary/15 text-secondary-foreground"
                            }`}
                          >
                            {isKlus ? <IconWrench size={12} /> : <IconLadder size={12} />}
                            {isKlus ? "Klus" : "Verhuur"}
                          </span>
                          {l.status !== "actief" ? (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                              {l.status}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="font-serif text-lg leading-tight">
                          {l.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {l.description}
                        </p>
                        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <IconLeaf size={12} />
                            {l.neighborhood ?? (l.postcode_area ? `Postcodegebied ${l.postcode_area}` : "In de buurt")}
                          </div>
                          <div className="font-serif text-base">
                            {formatPrice(l.price_cents, l.price_unit)}
                          </div>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function formatPrice(cents: number | null, unit: string) {
  if (unit === "bieden" || cents === null) return "Op basis van bod";
  if (unit === "gratis") return "Gratis";
  const euros = (cents / 100).toLocaleString("nl-NL", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
  const suffix =
    unit === "per_uur"
      ? "/uur"
      : unit === "per_dag"
        ? "/dag"
        : unit === "per_week"
          ? "/week"
          : "";
  return `${euros}${suffix}`;
}
