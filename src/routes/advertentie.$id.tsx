import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useState } from "react";
import { getListingDetail, type ListingDetail } from "@/lib/listing-detail.functions";
import { AuthNavButton } from "@/components/auth-nav-button";
import { MobileNav } from "@/components/mobile-nav";
import { FavoriteButton } from "@/components/favorite-button";
import { BoostCheckoutModal } from "@/components/boost-checkout";
import { RentalBookingModal } from "@/components/rental-booking";
import { UrgentBadge } from "@/components/urgent-badge";
import { ReportButton, ReportDialog } from "@/components/report-dialog";

import {
  IconLoop,
  IconWrench,
  IconLadder,
  IconLeaf,
  IconShield,
  IconSpark,
  IconUser,
} from "@/components/icons";
import { useSession } from "@/hooks/use-session";
import { RatingSummary, UserReviewsList, ReviewForm } from "@/components/reviews";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { reportLovableError } from "@/lib/lovable-error-reporting";


export const Route = createFileRoute("/advertentie/$id")({
  loader: async ({ params }) => {
    const detail = await getListingDetail({ data: { id: params.id } });
    if (!detail) throw notFound();
    return { detail };
  },
  head: ({ loaderData }) => {
    const d = loaderData?.detail;
    if (!d) return { meta: [{ title: "Advertentie · LocalLoop" }] };
    const title = `${d.title} · LocalLoop`;
    const desc = d.description.slice(0, 155);
    const img = d.images[0];
    const meta = [
      { title },
      { name: "description", content: desc },
      { property: "og:title", content: title },
      { property: "og:description", content: desc },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    if (img) {
      meta.push({ property: "og:image", content: img });
      meta.push({ name: "twitter:image", content: img });
    }
    return { meta };
  },
  component: DetailPage,
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    useEffect(() => {
      reportLovableError(error, { boundary: "advertentie_detail" });
    }, [error]);
    return (
      <div className="mx-auto max-w-2xl p-10 text-center">
        <h1 className="font-serif text-3xl">Er ging iets mis</h1>
        <p className="mt-2 text-muted-foreground">{error.message}</p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-4 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
        >
          Opnieuw proberen
        </button>
      </div>
    );
  },
  notFoundComponent: () => (
    <div className="min-h-screen bg-paper-grain">
      <DetailNav />
      <div className="mx-auto max-w-2xl p-10 text-center">
        <h1 className="font-serif text-3xl">Advertentie niet gevonden</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Deze advertentie bestaat niet meer of is gepauzeerd.
        </p>
        <Link
          to="/buurt"
          className="mt-6 inline-flex rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground"
        >
          Bekijk ander aanbod
        </Link>
      </div>
    </div>
  ),
});

function DetailPage() {
  const { detail } = Route.useLoaderData();
  const [activeImg, setActiveImg] = useState(0);
  const [boostOpen, setBoostOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const { user } = useSession();
  const isOwner = user?.id != null && detail.owner?.id === user.id;

  const isKlus = detail.type === "klus";
  const cover = detail.images[activeImg];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("boost") === "success") {
      const url = new URL(window.location.href);
      url.searchParams.delete("boost");
      window.history.replaceState({}, "", url.toString());
    }
    if (params.get("boost") === "open") {
      setBoostOpen(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("boost");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  return (
    <div className="min-h-screen bg-paper-grain">
      <DetailNav />
      <main className="mx-auto max-w-5xl px-5 py-8">
        <Link
          to="/buurt"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Terug naar aanbod
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            {detail.images.length > 0 ? (
              <>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border bg-muted">
                  <img
                    src={cover}
                    alt={detail.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                {detail.images.length > 1 ? (
                  <div className="mt-3 flex gap-2 overflow-x-auto">
                    {detail.images.map((src: string, i: number) => (
                      <button
                        key={src}
                        onClick={() => setActiveImg(i)}
                        className={`h-16 w-20 flex-shrink-0 overflow-hidden rounded-lg border-2 transition ${
                          i === activeImg
                            ? "border-primary"
                            : "border-transparent opacity-70 hover:opacity-100"
                        }`}
                      >
                        <img src={src} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="flex aspect-[4/3] w-full items-center justify-center rounded-3xl border border-dashed border-border bg-card text-muted-foreground">
                Geen foto's
              </div>
            )}

            <div className="mt-6">
              <div className="flex items-center gap-2">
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
                {detail.category_label ? (
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                    {detail.category_label}
                  </span>
                ) : null}
                {detail.is_urgent ? <UrgentBadge size="md" /> : null}
              </div>

              <h1 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
                {detail.title}
              </h1>

              <div className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                <IconLeaf size={14} />
                {detail.neighborhood
                  ? `${detail.neighborhood} · postcodegebied ${detail.postcode_area}`
                  : `Postcodegebied ${detail.postcode_area}`}
              </div>

              <div className="mt-6 whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">
                {detail.description}
              </div>

              <div className="mt-6 flex items-start gap-2 rounded-2xl bg-muted/60 p-3 text-[12px] leading-relaxed text-muted-foreground">
                <IconShield size={14} />
                <span>
                  Locatie is bewust vaag getoond. Het precieze adres wordt pas
                  gedeeld nadat jullie samen een afspraak maken.
                </span>
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="rounded-3xl border border-border bg-card p-5 shadow-soft">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Prijs
              </div>
              <div className="mt-1 font-serif text-3xl text-foreground">
                {formatPrice(detail.price_cents, detail.price_unit)}
              </div>
              <div className="text-xs text-muted-foreground">
                {formatUnit(detail.price_unit)}
              </div>

              {isOwner ? (
                <div className="mt-5 flex flex-col gap-2">
                  {isKlus && !detail.is_urgent ? (
                    <button
                      onClick={() => setBoostOpen(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-orange-500 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-soft hover:bg-orange-600"
                    >
                      <IconSpark size={14} />
                      Maak noodklus · €3
                    </button>
                  ) : null}
                  {detail.is_urgent ? (
                    <div className="rounded-2xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900">
                      <div className="font-semibold">Noodklus actief</div>
                      {detail.urgent_until ? (
                        <div className="mt-0.5 text-orange-800/80">
                          Tot {new Date(detail.urgent_until).toLocaleDateString("nl-NL", { day: "numeric", month: "long" })}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <Link
                    to="/advertentie/$id/bewerken"
                    params={{ id: detail.id }}
                    className="rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground shadow-soft hover:opacity-90"
                  >
                    Bewerk advertentie
                  </Link>
                  <Link
                    to="/mijn"
                    className="rounded-full border border-border bg-background px-4 py-2 text-center text-sm text-foreground hover:border-primary/40"
                  >
                    Ga naar mijn overzicht
                  </Link>
                </div>
              ) : (
                <>
                  {detail.type === "verhuur" && detail.price_unit === "per_dag" && detail.price_cents ? (
                    <button
                      onClick={() => {
                        if (!user) {
                          window.location.href = `/auth?redirect=${encodeURIComponent(`/advertentie/${detail.id}`)}&mode=in`;
                          return;
                        }
                        setBookOpen(true);
                      }}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft hover:opacity-90"
                    >
                      <IconShield size={14} />
                      Reserveer met borg
                    </button>
                  ) : null}
                  <ContactBlock listingId={detail.id} />
                </>
              )}


            </div>

            <OwnerCard owner={detail.owner} />

            {!isOwner && user ? (
              <div className="flex justify-end">
                <ReportButton onClick={() => setReportOpen(true)} />
              </div>
            ) : null}
          </aside>
        </div>

        {detail.owner?.id ? (
          <section className="mt-12 border-t border-border pt-8">
            <div className="flex items-end justify-between">
              <h2 className="font-serif text-2xl">
                Reviews over {detail.owner.display_name ?? "de aanbieder"}
              </h2>
              <RatingSummary userId={detail.owner.id} compact />
            </div>

            {!isOwner ? (
              <div className="mt-6 max-w-3xl">
                <LeaveReviewSection
                  listingId={detail.id}
                  ownerId={detail.owner.id}
                  ownerName={detail.owner.display_name ?? "de aanbieder"}
                />
              </div>
            ) : null}

            <div className="mt-6 max-w-3xl">
              <UserReviewsList userId={detail.owner.id} />
            </div>
          </section>
        ) : null}

      </main>

      {boostOpen ? (
        <BoostCheckoutModal
          listingId={detail.id}
          onClose={() => setBoostOpen(false)}
        />
      ) : null}
      {bookOpen && detail.price_cents ? (
        <RentalBookingModal
          listingId={detail.id}
          title={detail.title}
          pricePerDayCents={detail.price_cents}
          onClose={() => setBookOpen(false)}
        />
      ) : null}
      {reportOpen ? (
        <ReportDialog
          targetType="listing"
          listingId={detail.id}
          targetLabel={`Advertentie: ${detail.title}`}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </div>
  );
}

function LeaveReviewSection({
  listingId,
  ownerId,
  ownerName,
}: {
  listingId: string;
  ownerId: string;
  ownerName: string;
}) {
  const { user } = useSession();

  const { data, isLoading } = useQuery({
    queryKey: ["review-context", listingId, user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data: convs, error } = await supabase
        .from("conversations")
        .select("id,buyer_id,seller_id")
        .eq("listing_id", listingId)
        .or(`buyer_id.eq.${user!.id},seller_id.eq.${user!.id}`)
        .limit(1);
      if (error) throw error;
      const conv = convs?.[0];
      if (!conv) return { conv: null, otherHasReplied: false };
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", conv.id)
        .eq("sender_id", ownerId);
      return { conv, otherHasReplied: (count ?? 0) > 0 };
    },
  });

  if (!user) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-5 text-center">
        <p className="text-sm text-muted-foreground">
          Log in om {ownerName} te beoordelen met sterren en een review.
        </p>
        <Link
          to="/auth"
          search={{ redirect: `/advertentie/${listingId}`, mode: "in" }}
          className="mt-3 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-soft"
        >
          Inloggen
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-5 text-center text-sm text-muted-foreground">
        Laden…
      </div>
    );
  }

  if (!data?.conv) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <IconSpark size={14} className="text-primary" />
          Beoordeel {ownerName}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Reviews kunnen achtergelaten worden nadat je contact hebt gehad met
          {" "}
          {ownerName}. Start een gesprek — na de eerste reactie kun je hier
          sterren en een review toevoegen.
        </p>
        <Link
          to="/berichten/start/$listingId"
          params={{ listingId }}
          className="mt-3 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-soft"
        >
          Start een gesprek
        </Link>
      </div>
    );
  }

  return (
    <ReviewForm
      conversationId={data.conv.id}
      listingId={listingId}
      revieweeId={ownerId}
      revieweeName={ownerName}
      otherHasReplied={data.otherHasReplied}
    />
  );
}


function ContactBlock({ listingId }: { listingId: string }) {
  const { user } = useSession();
  return (
    <div className="mt-5">
      {user ? (
        <Link
          to="/berichten/start/$listingId"
          params={{ listingId }}
          className="block w-full rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90"
        >
          Stuur bericht
        </Link>
      ) : (
        <Link
          to="/auth"
          search={{ redirect: `/advertentie/${listingId}`, mode: "in" }}
          className="block w-full rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90"
        >
          Log in om bericht te sturen
        </Link>
      )}
      <div className="mt-2 flex justify-center">
        <FavoriteButton listingId={listingId} variant="inline" />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Chat rechtstreeks met de aanbieder. Blijf op LocalLoop — deel geen
        betaalgegevens buiten het platform.
      </p>
    </div>
  );
}



function OwnerCard({ owner }: { owner: ListingDetail["owner"] }) {
  if (!owner) {
    return (
      <div className="rounded-3xl border border-border bg-card p-5">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">
          Aanbieder
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Deze advertentie is anoniem geplaatst.
        </p>
      </div>
    );
  }
  const initial = (owner.display_name ?? "?").slice(0, 1).toUpperCase();
  const joined = owner.joined_at
    ? new Date(owner.joined_at).toLocaleDateString("nl-NL", {
        month: "long",
        year: "numeric",
      })
    : null;
  return (
    <div className="rounded-3xl border border-border bg-card p-5">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">
        Aanbieder
      </div>
      <div className="mt-3 flex items-center gap-3">
        {owner.avatar_url ? (
          <img
            src={owner.avatar_url}
            alt=""
            className="h-12 w-12 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <span className="font-serif text-lg">{initial}</span>
          </div>
        )}
        <div className="min-w-0">
          <div className="truncate font-medium text-foreground">
            {owner.display_name ?? "Buur"}
          </div>
          {owner.buurt ? (
            <div className="truncate text-xs text-muted-foreground">
              {owner.buurt}
            </div>
          ) : null}
          {joined ? (
            <div className="text-[11px] text-muted-foreground">
              Buur sinds {joined}
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
        <VerifyBadge active={owner.id_verified} label="ID-verificatie" />
        <VerifyBadge active={owner.phone_verified} label="Telefoon" />
      </div>
      {owner.id ? (
        <div className="mt-3">
          <RatingSummary userId={owner.id} />
        </div>
      ) : null}

    </div>
  );
}


function VerifyBadge({ active, label }: { active: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
        active
          ? "bg-emerald-100 text-emerald-800"
          : "bg-muted text-muted-foreground"
      }`}
    >
      <IconShield size={10} />
      {label} {active ? "✓" : "—"}
    </span>
  );
}

function DetailNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
            <IconLoop size={18} />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">
            LocalLoop
          </span>
        </Link>
        <nav className="hidden gap-6 text-sm text-muted-foreground md:flex">
          <Link to="/buurt" className="hover:text-foreground">In de buurt</Link>
          <Link to="/kaart" className="hover:text-foreground">Kaart</Link>
        </nav>
        <div className="flex items-center gap-2">
          <AuthNavButton />
          <MobileNav showAuthShortcuts />
        </div>
      </div>
    </header>
  );
}

function formatPrice(cents: number | null, unit: ListingDetail["price_unit"]) {
  if (unit === "bieden" || cents == null) return "In overleg";
  return (cents / 100).toLocaleString("nl-NL", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

function formatUnit(unit: ListingDetail["price_unit"]) {
  switch (unit) {
    case "vast": return "vaste prijs";
    case "per_uur": return "per uur";
    case "per_dag": return "per dag";
    case "per_week": return "per week";
    case "bieden": return "prijs in overleg";
  }
}

// keep IconUser referenced to avoid tree-shake warnings elsewhere
void IconUser;
