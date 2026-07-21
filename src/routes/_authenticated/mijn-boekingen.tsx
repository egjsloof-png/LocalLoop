import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  listMyBookings,
  confirmPickup,
  confirmReturn,
  cancelBooking,
  openDispute,
} from "@/lib/rental.functions";
import { useSession } from "@/hooks/use-session";
import { IconShield, IconLoop } from "@/components/icons";

export const Route = createFileRoute("/_authenticated/mijn-boekingen")({
  head: () => ({
    meta: [
      { title: "Mijn boekingen · LocalLoop" },
      { name: "description", content: "Beheer je huur- en verhuurboekingen." },
    ],
  }),
  component: BookingsPage,
});

function fmtEuro(cents: number) {
  return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(cents / 100);
}
function fmtDate(iso: string) {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "short",
  });
}

const STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  pending_payment: { label: "Betaling nog niet voltooid", tone: "bg-muted text-muted-foreground" },
  reserved: { label: "Gereserveerd", tone: "bg-secondary/20 text-secondary-foreground" },
  picked_up: { label: "Opgehaald", tone: "bg-primary/15 text-primary" },
  returned: { label: "Retour bevestigd", tone: "bg-primary/15 text-primary" },
  completed: { label: "Afgerond · borg terug", tone: "bg-emerald-100 text-emerald-800" },
  cancelled: { label: "Geannuleerd", tone: "bg-muted text-muted-foreground" },
  disputed: { label: "In geschil", tone: "bg-orange-100 text-orange-900" },
};

function BookingsPage() {
  const [tab, setTab] = useState<"renter" | "owner">("renter");
  const fetchList = useServerFn(listMyBookings);
  const { user } = useSession();
  const q = useQuery({
    queryKey: ["my-bookings", tab],
    queryFn: () => fetchList({ data: { role: tab } }),
  });

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="font-serif text-3xl">Mijn boekingen</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Beheer huur en verhuur, bevestig ophaal/retour en houd de borg in de gaten.
            </p>
          </div>
          <Link
            to="/mijn"
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Naar mijn advertenties
          </Link>
        </div>

        <div className="mt-6 inline-flex rounded-full border border-border bg-background p-1 text-sm">
          <TabButton active={tab === "renter"} onClick={() => setTab("renter")}>
            Ik huur
          </TabButton>
          <TabButton active={tab === "owner"} onClick={() => setTab("owner")}>
            Ik verhuur
          </TabButton>
        </div>

        <div className="mt-6 space-y-4">
          {q.isLoading ? (
            <div className="text-sm text-muted-foreground">Laden...</div>
          ) : q.data && q.data.length > 0 ? (
            q.data.map((b: any) => (
              <BookingCard
                key={b.id}
                booking={b}
                isOwner={b.owner_id === user?.id}
                onChanged={() => q.refetch()}
              />
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Nog geen boekingen in deze weergave.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 ${
        active ? "bg-foreground text-background" : "text-muted-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function BookingCard({
  booking,
  isOwner,
  onChanged,
}: {
  booking: any;
  isOwner: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const status = STATUS_LABELS[booking.status] ?? { label: booking.status, tone: "bg-muted" };

  const fnPickup = useServerFn(confirmPickup);
  const fnReturn = useServerFn(confirmReturn);
  const fnCancel = useServerFn(cancelBooking);
  const fnDispute = useServerFn(openDispute);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      const res: any = await fn();
      if (res && "error" in res && res.error) throw new Error(res.error);
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fout");
    } finally {
      setBusy(false);
    }
  };

  const cover = booking.listing?.images?.[0];
  const canPickup = ["reserved", "picked_up"].includes(booking.status);
  const canReturn = ["picked_up", "returned"].includes(booking.status);
  const canCancel = ["pending_payment", "reserved"].includes(booking.status);
  const canDispute = ["picked_up", "returned"].includes(booking.status);

  return (
    <article className="rounded-3xl border border-border bg-card p-4 shadow-sm">
      <div className="flex gap-4">
        {cover ? (
          <img
            src={cover}
            alt=""
            className="h-24 w-24 flex-shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <div className="h-24 w-24 flex-shrink-0 rounded-2xl bg-muted" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/advertentie/$id"
              params={{ id: booking.listing_id }}
              className="truncate font-serif text-lg hover:underline"
            >
              {booking.listing?.title ?? "Advertentie"}
            </Link>
            <span className={`rounded-full px-2 py-0.5 text-xs ${status.tone}`}>{status.label}</span>
          </div>
          <div className="mt-1 text-sm text-muted-foreground">
            {fmtDate(booking.start_date)} – {fmtDate(booking.end_date)} · {booking.days} dag(en) ·{" "}
            {isOwner ? "Jij verhuurt" : "Jij huurt"}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-4">
            <div>Huur: <span className="text-foreground">{fmtEuro(booking.rental_cents)}</span></div>
            <div>Servicefee: <span className="text-foreground">{fmtEuro(booking.service_fee_cents)}</span></div>
            <div>Borg: <span className="text-foreground">{fmtEuro(booking.deposit_cents)}</span></div>
            <div>Totaal: <span className="text-foreground">{fmtEuro(booking.total_cents)}</span></div>
          </div>

          {booking.status === "reserved" && !isOwner ? (
            <div className="mt-3 rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm">
              <div className="flex items-center gap-2 font-medium text-primary">
                <IconShield size={14} /> Deel je pincode bij het ophalen
              </div>
              <div className="mt-1 font-mono text-2xl tracking-widest">{booking.pickup_code}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                De verhuurder voert deze code in om de overdracht te bevestigen.
              </p>
            </div>
          ) : null}

          {booking.status === "completed" ? (
            <div className="mt-3 inline-flex items-center gap-2 text-xs text-emerald-800">
              <IconLoop size={12} /> Borg is teruggestort op je betaalmethode.
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-2">
            {isOwner && canPickup ? (
              <div className="flex items-center gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Pincode"
                  className="w-24 rounded-full border border-border bg-background px-3 py-1.5 text-sm"
                />
                <button
                  disabled={busy}
                  onClick={() => run(() => fnPickup({ data: { bookingId: booking.id, code } }))}
                  className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-soft hover:opacity-90 disabled:opacity-60"
                >
                  Bevestig ophaal
                </button>
              </div>
            ) : null}
            {!isOwner && canPickup && !booking.renter_confirmed_pickup_at ? (
              <button
                disabled={busy}
                onClick={() => run(() => fnPickup({ data: { bookingId: booking.id } }))}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs hover:border-primary/40"
              >
                Ik heb opgehaald
              </button>
            ) : null}
            {canReturn ? (
              <button
                disabled={busy}
                onClick={() => run(() => fnReturn({ data: { bookingId: booking.id } }))}
                className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground shadow-soft hover:opacity-90 disabled:opacity-60"
              >
                {isOwner ? "Retour ontvangen" : "Bevestig retour"}
              </button>
            ) : null}
            {canCancel ? (
              <button
                disabled={busy}
                onClick={() => {
                  if (!confirm("Boeking annuleren? Betaalde bedragen worden teruggestort.")) return;
                  run(() => fnCancel({ data: { bookingId: booking.id } }));
                }}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground hover:border-destructive/40 hover:text-destructive"
              >
                Annuleer
              </button>
            ) : null}
            {canDispute ? (
              <button
                disabled={busy}
                onClick={() => {
                  const reason = prompt("Wat is er aan de hand? (kort beschrijven)");
                  if (!reason || reason.length < 5) return;
                  run(() => fnDispute({ data: { bookingId: booking.id, reason } }));
                }}
                className="rounded-full border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs text-orange-900 hover:bg-orange-100"
              >
                Geschil openen
              </button>
            ) : null}
          </div>
          {err ? <div className="mt-2 text-xs text-destructive">{err}</div> : null}
        </div>
      </div>
    </article>
  );
}
