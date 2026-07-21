import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  IconLoop,
  IconWrench,
  IconLadder,
  IconLeaf,
  IconShield,
  IconSpark,
} from "@/components/icons";
import { AuthNavButton } from "@/components/auth-nav-button";
import { MobileNav } from "@/components/mobile-nav";
import { FavoriteButton } from "@/components/favorite-button";
import { UrgentBadge } from "@/components/urgent-badge";

export const Route = createFileRoute("/buurt")({
  component: Buurt,
  head: () => ({
    meta: [
      { title: "In de buurt · LocalLoop" },
      {
        name: "description",
        content:
          "Ontdek klusjes en verhuur bij jou om de hoek. Vers uit de buurt, geen tussenhandel.",
      },
      { property: "og:title", content: "In de buurt · LocalLoop" },
      {
        property: "og:description",
        content:
          "Klusjes en verhuur uit jouw eigen buurt. Jouw buurt, in een loop.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-2xl p-10 text-center">
      <h1 className="font-serif text-3xl">Er ging iets mis</h1>
      <p className="mt-2 text-muted-foreground">{error.message}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-2xl p-10 text-center">
      <h1 className="font-serif text-3xl">Niet gevonden</h1>
    </div>
  ),
});

type Listing = {
  id: string;
  type: "klus" | "verhuur";
  category_id: string;
  title: string;
  description: string;
  price_cents: number | null;
  price_unit: "vast" | "per_uur" | "per_dag" | "per_week" | "bieden";
  postcode_area: string;
  neighborhood: string | null;
  is_demo: boolean;
  created_at: string;
  images: string[] | null;
  is_urgent: boolean;
  urgent_until: string | null;
  owner_id: string | null;
};

type OwnerInfo = {
  display_name: string | null;
  avatar_url: string | null;
};

type RatingInfo = { avg: number; count: number };

type Category = { id: string; label: string; sort_order: number };

type FilterType = "alles" | "klus" | "verhuur";

function Buurt() {
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [owners, setOwners] = useState<Record<string, OwnerInfo>>({});
  const [ratings, setRatings] = useState<Record<string, RatingInfo>>({});
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>("alles");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [l, c] = await Promise.all([
        supabase
          .from("listings")
          .select(
            "id,type,category_id,title,description,price_cents,price_unit,postcode_area,neighborhood,is_demo,created_at,images,is_urgent,urgent_until,owner_id",
          )
          .eq("status", "actief")
          .order("is_urgent", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(60),
        supabase
          .from("listing_categories")
          .select("id,label,sort_order")
          .order("sort_order", { ascending: true }),
      ]);
      if (cancelled) return;
      if (l.error) setError(l.error.message);
      else setListings(l.data as Listing[]);
      if (!c.error && c.data) setCategories(c.data as Category[]);

      // Fetch owner info + rating aggregates
      const ownerIds = Array.from(
        new Set(((l.data ?? []) as Listing[]).map((x) => x.owner_id).filter(Boolean) as string[]),
      );
      if (ownerIds.length > 0) {
        const [pRes, rRes] = await Promise.all([
          supabase.from("profiles").select("id,display_name,avatar_url").in("id", ownerIds),
          supabase.from("reviews").select("reviewee_id,rating").in("reviewee_id", ownerIds),
        ]);
        if (cancelled) return;
        if (pRes.data) {
          const map: Record<string, OwnerInfo> = {};
          for (const p of pRes.data as { id: string; display_name: string | null; avatar_url: string | null }[]) {
            map[p.id] = { display_name: p.display_name, avatar_url: p.avatar_url };
          }
          setOwners(map);
        }
        if (rRes.data) {
          const agg: Record<string, { sum: number; count: number }> = {};
          for (const r of rRes.data as { reviewee_id: string; rating: number }[]) {
            const cur = agg[r.reviewee_id] ?? { sum: 0, count: 0 };
            cur.sum += r.rating;
            cur.count += 1;
            agg[r.reviewee_id] = cur;
          }
          const out: Record<string, RatingInfo> = {};
          for (const [k, v] of Object.entries(agg)) {
            out[k] = { avg: v.sum / v.count, count: v.count };
          }
          setRatings(out);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!listings) return [];
    const now = Date.now();
    const isLive = (x: Listing) =>
      x.is_urgent && (!x.urgent_until || new Date(x.urgent_until).getTime() > now);
    return listings
      .filter((x) => {
        if (filter !== "alles" && x.type !== filter) return false;
        if (categoryId && x.category_id !== categoryId) return false;
        if (query) {
          const q = query.toLowerCase();
          if (
            !x.title.toLowerCase().includes(q) &&
            !x.description.toLowerCase().includes(q) &&
            !(x.neighborhood ?? "").toLowerCase().includes(q)
          )
            return false;
        }
        return true;
      })
      .sort((a, b) => {
        const au = isLive(a) ? 1 : 0;
        const bu = isLive(b) ? 1 : 0;
        if (au !== bu) return bu - au;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [listings, filter, categoryId, query]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <BuurtNav />
      <section className="border-b border-border/60 bg-paper-grain">
        <div className="mx-auto max-w-6xl px-5 py-10 md:py-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Demo-aanbod uit heel Nederland
          </span>
          <h1 className="mt-4 font-serif text-4xl leading-tight md:text-5xl">
            Wat speelt er <span className="text-primary">in de buurt</span>?
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Een voorproefje van hoe LocalLoop eruit gaat zien. Dit aanbod is
            voorbeeld-data om het gevoel te laten zien — echt aanbod komt zodra
            de eerste buren zich aanmelden.
          </p>

          <div className="mt-8 flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "alles", label: "Alles", icon: <IconLoop size={14} /> },
                  { id: "klus", label: "Klusjes", icon: <IconWrench size={14} /> },
                  {
                    id: "verhuur",
                    label: "Verhuur",
                    icon: <IconLadder size={14} />,
                  },
                ] as const
              ).map((t) => {
                const active = filter === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setFilter(t.id)}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-soft"
                        : "border-border bg-card text-foreground hover:border-primary/40"
                    }`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setCategoryId(null)}
                className={`rounded-full px-3 py-1.5 text-xs transition ${
                  categoryId === null
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:bg-muted/70"
                }`}
              >
                Alle categorieën
              </button>
              {categories.map((c) => {
                const active = categoryId === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setCategoryId(active ? null : c.id)}
                    className={`rounded-full px-3 py-1.5 text-xs transition ${
                      active
                        ? "bg-foreground text-background"
                        : "bg-muted text-muted-foreground hover:bg-muted/70"
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="relative max-w-md">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zoek op titel, buurt of trefwoord…"
                className="w-full rounded-full border border-border bg-card px-5 py-3 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12">
        {error && (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
            Kon aanbod niet laden: {error}
          </div>
        )}

        {!error && listings === null && <SkeletonGrid />}

        {!error && listings !== null && filtered.length === 0 && (
          <div className="rounded-3xl border border-border bg-card p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <IconSpark />
            </div>
            <h3 className="mt-4 font-serif text-2xl">Nog niets gevonden</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Pas de filters aan of wees zelf de eerste — meld je aan op de
              wachtlijst.
            </p>
          </div>
        )}

        {filtered.length > 0 && (
          <>
            <div className="mb-6 flex items-baseline justify-between">
              <p className="text-sm text-muted-foreground">
                {filtered.length}{" "}
                {filtered.length === 1 ? "advertentie" : "advertenties"}
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((l) => (
                <ListingCard
                  key={l.id}
                  listing={l}
                  owner={l.owner_id ? owners[l.owner_id] : undefined}
                  rating={l.owner_id ? ratings[l.owner_id] : undefined}
                />
              ))}
            </div>
          </>
        )}
      </section>

      <BuurtFooter />
    </div>
  );
}

function BuurtNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"
          >
            <IconLoop size={18} />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">
            LocalLoop
          </span>
        </Link>
        <nav className="hidden gap-8 text-sm text-muted-foreground md:flex">
          <Link to="/" className="hover:text-foreground">
            Home
          </Link>
          <Link to="/buurt" className="text-foreground">
            In de buurt
          </Link>
          <Link to="/kaart" className="hover:text-foreground">
            Kaart
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <AuthNavButton />
          <MobileNav showAuthShortcuts />
        </div>

      </div>
    </header>
  );
}

function ListingCard({
  listing,
  owner,
  rating,
}: {
  listing: Listing;
  owner?: OwnerInfo;
  rating?: RatingInfo;
}) {
  const isKlus = listing.type === "klus";
  const cover = listing.images?.[0];
  const isUrgent =
    listing.is_urgent &&
    (!listing.urgent_until || new Date(listing.urgent_until).getTime() > Date.now());
  const displayName = owner?.display_name ?? "Buur";
  const initial = displayName.slice(0, 1).toUpperCase();
  return (
    <div className="relative">
      <FavoriteButton listingId={listing.id} />
      {isUrgent ? (
        <div className="absolute left-3 top-3 z-10">
          <UrgentBadge />
        </div>
      ) : null}
      <Link
        to="/advertentie/$id"
        params={{ id: listing.id }}
        className={`group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40 ${
          isUrgent ? "border-orange-400/60 ring-1 ring-orange-300/40" : "border-border"
        }`}
      >
        {cover ? (
          <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
            <img
              src={cover}
              alt={listing.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            />
          </div>
        ) : null}
        <div className="flex flex-1 flex-col p-6">
          <div className="mb-4 flex items-center justify-between">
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
            {listing.is_demo && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                demo
              </span>
            )}
          </div>

          <h3 className="font-serif text-xl leading-tight text-balance">
            {listing.title}
          </h3>
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {listing.description}
          </p>

          {listing.owner_id ? (
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-muted/50 px-3 py-2">
              {owner?.avatar_url ? (
                <img
                  src={owner.avatar_url}
                  alt=""
                  className="h-7 w-7 flex-shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                  {initial}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-foreground">
                  {displayName}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <MiniStars value={rating?.avg ?? 0} />
                  {rating && rating.count > 0 ? (
                    <span>
                      {rating.avg.toFixed(1)} · {rating.count}
                    </span>
                  ) : (
                    <span>Nog geen reviews</span>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex items-end justify-between border-t border-border/60 pt-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <IconLeaf size={12} />
              {listing.neighborhood ?? `Postcodegebied ${listing.postcode_area}`}
            </div>
            <div className="text-right">
              <div className="font-serif text-lg text-foreground">
                {formatPrice(listing.price_cents, listing.price_unit)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {formatUnit(listing.price_unit)}
              </div>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
}

function MiniStars({ value }: { value: number }) {
  const rounded = Math.round(value);
  return (
    <span className="inline-flex" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          width={10}
          height={10}
          viewBox="0 0 24 24"
          fill={n <= rounded ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={1.6}
          className={n <= rounded ? "text-primary" : "text-muted-foreground/50"}
        >
          <path d="M12 2.5l2.9 6.2 6.6.8-4.9 4.5 1.3 6.5L12 17.3 6.1 20.5l1.3-6.5L2.5 9.5l6.6-.8L12 2.5z" />
        </svg>
      ))}
    </span>
  );
}



function SkeletonGrid() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-56 animate-pulse rounded-3xl border border-border bg-card"
        />
      ))}
    </div>
  );
}

function BuurtFooter() {
  return (
    <footer className="border-t border-border/60 bg-paper-grain">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-5 py-10 text-center text-sm text-muted-foreground">
        <div className="flex items-center gap-2 text-foreground">
          <IconShield size={14} />
          <span>LocalLoop is een elektronisch prikbord voor jouw buurt.</span>
        </div>
        <p>
          © {new Date().getFullYear()} LocalLoop · Jouw buurt, in een loop.
        </p>
      </div>
    </footer>
  );
}

function formatPrice(cents: number | null, unit: Listing["price_unit"]) {
  if (unit === "bieden" || cents == null) return "In overleg";
  const euros = (cents / 100).toLocaleString("nl-NL", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
  return euros;
}

function formatUnit(unit: Listing["price_unit"]) {
  switch (unit) {
    case "vast":
      return "vaste prijs";
    case "per_uur":
      return "per uur";
    case "per_dag":
      return "per dag";
    case "per_week":
      return "per week";
    case "bieden":
      return "bieden";
  }
}
