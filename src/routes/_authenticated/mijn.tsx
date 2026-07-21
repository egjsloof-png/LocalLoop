import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AuthNavButton } from "@/components/auth-nav-button";
import { IconLoop } from "@/components/icons";

export const Route = createFileRoute("/_authenticated/mijn")({
  component: MijnPage,
  head: () => ({
    meta: [{ title: "Mijn advertenties — LocalLoop" }],
  }),
});

type MyListing = {
  id: string;
  type: "klus" | "verhuur";
  title: string;
  postcode_area: string | null;
  status: "actief" | "gepauzeerd" | "vervuld" | "verwijderd";
  price_cents: number | null;
  price_unit: string;
  created_at: string;
};

function MijnPage() {
  const qc = useQueryClient();

  const { data: userData } = useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user;
    },
    staleTime: 60_000,
  });

  const { data: listings = [], isLoading } = useQuery({
    queryKey: ["my-listings", userData?.id],
    enabled: !!userData?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("id,type,title,postcode_area,status,price_cents,price_unit,created_at")
        .eq("owner_id", userData!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as MyListing[];
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: MyListing["status"] }) => {
      const { error } = await supabase.from("listings").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-listings"] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("listings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-listings"] }),
  });

  return (
    <div className="min-h-screen bg-paper-grain">
      <PageHeader />
      <main className="mx-auto max-w-4xl px-5 py-10">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl">Mijn advertenties</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Welkom terug{userData?.user_metadata?.display_name
                ? `, ${userData.user_metadata.display_name}`
                : ""}
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/mijn-boekingen"
              className="rounded-full border border-border bg-background px-4 py-2 text-sm text-foreground hover:border-primary/40"
            >
              Mijn boekingen
            </Link>
            <Link
              to="/plaatsen"
              className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-soft hover:opacity-90"
            >
              + Nieuwe advertentie
            </Link>
          </div>

        </div>

        <div className="mt-8">
          {isLoading ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Laden…
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <p className="font-serif text-lg text-foreground">Nog niks geplaatst</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Zet je eerste klusje of verhuur online en laat je buren het zien.
              </p>
              <Link
                to="/plaatsen"
                className="mt-4 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-soft hover:opacity-90"
              >
                Start je eerste advertentie
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {listings.map((l) => (
                <li
                  key={l.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          l.type === "klus"
                            ? "bg-primary/10 text-primary"
                            : "bg-secondary/15 text-secondary"
                        }`}
                      >
                        {l.type}
                      </span>
                      <StatusBadge status={l.status} />
                    </div>
                    <Link
                      to="/advertentie/$id"
                      params={{ id: l.id }}
                      className="mt-1 block truncate font-medium text-foreground hover:text-primary"
                    >
                      {l.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {l.postcode_area ? `Postcodegebied ${l.postcode_area}` : "—"} · {formatPrice(l.price_cents, l.price_unit)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/advertentie/$id/bewerken"
                      params={{ id: l.id }}
                      className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:border-primary/40"
                    >
                      Bewerk
                    </Link>
                    {l.status === "actief" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setStatus.mutate({ id: l.id, status: "gepauzeerd" })
                        }
                        className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:border-primary/40"
                      >
                        Pauzeer
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setStatus.mutate({ id: l.id, status: "actief" })
                        }
                        className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium hover:border-primary/40"
                      >
                        Activeer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("Advertentie definitief verwijderen?")) {
                          remove.mutate(l.id);
                        }
                      }}
                      className="rounded-full border border-destructive/30 bg-background px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                    >
                      Verwijder
                    </button>
                  </div>

                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}

function StatusBadge({ status }: { status: MyListing["status"] }) {
  const styles: Record<MyListing["status"], string> = {
    actief: "bg-emerald-100 text-emerald-800",
    gepauzeerd: "bg-amber-100 text-amber-800",
    vervuld: "bg-muted text-muted-foreground",
    verwijderd: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function formatPrice(cents: number | null, unit: string): string {
  if (unit === "bieden" || cents == null) return "prijs op aanvraag";
  const euro = (cents / 100).toLocaleString("nl-NL", {
    style: "currency",
    currency: "EUR",
  });
  const suffix: Record<string, string> = {
    per_uur: " /uur",
    per_dag: " /dag",
    per_stuk: " /stuk",
    vast: "",
  };
  return `${euro}${suffix[unit] ?? ""}`;
}

function PageHeader() {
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
        <AuthNavButton />
      </div>
    </header>
  );
}
