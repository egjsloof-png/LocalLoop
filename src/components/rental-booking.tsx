import { useCallback, useMemo, useState } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createRentalBooking } from "@/lib/rental.functions";
import { IconShield, IconLoop } from "@/components/icons";

type Props = {
  listingId: string;
  title: string;
  pricePerDayCents: number;
  suggestedDepositCents?: number;
  onClose: () => void;
};

function fmtEuro(cents: number) {
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

function daysBetween(a: string, b: string) {
  if (!a || !b) return 0;
  const s = new Date(a + "T00:00:00Z").getTime();
  const e = new Date(b + "T00:00:00Z").getTime();
  return Math.round((e - s) / 86400000) + 1;
}

export function RentalBookingModal({
  listingId,
  title,
  pricePerDayCents,
  suggestedDepositCents = 5000,
  onClose,
}: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [deposit, setDeposit] = useState(suggestedDepositCents);
  const [checkout, setCheckout] = useState<{ clientSecret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const days = Math.max(1, daysBetween(startDate, endDate));
  const rental = pricePerDayCents * days;
  const service = Math.max(50, Math.round(rental * 0.05));
  const total = rental + service + deposit;

  const start = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const returnUrl = `${window.location.origin}/mijn-boekingen?booked=1`;
      const res = await createRentalBooking({
        data: {
          listingId,
          startDate,
          endDate,
          depositCents: deposit,
          returnUrl,
          environment: getStripeEnvironment(),
        },
      });
      if ("error" in res) throw new Error(res.error);
      setCheckout({ clientSecret: res.clientSecret });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Onbekende fout");
    } finally {
      setLoading(false);
    }
  }, [listingId, startDate, endDate, deposit]);

  const options = useMemo(
    () => (checkout ? { fetchClientSecret: async () => checkout.clientSecret } : null),
    [checkout],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-lg rounded-3xl border border-border bg-background p-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-1 text-xs font-medium text-secondary-foreground">
              <IconShield size={12} />
              Veilig huren met borg
            </div>
            <h2 className="mt-3 font-serif text-2xl leading-tight">
              Reserveer {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              LocalLoop houdt je borg vast. Na retour zonder schade krijg je 'm
              automatisch terug op je rekening.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            Sluit
          </button>
        </div>

        {!checkout ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="text-muted-foreground">Van</span>
                <input
                  type="date"
                  min={today}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs">
                <span className="text-muted-foreground">Tot en met</span>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="text-muted-foreground">Borg (€)</span>
              <input
                type="number"
                min={0}
                max={5000}
                step={5}
                value={deposit / 100}
                onChange={(e) =>
                  setDeposit(Math.max(0, Math.round(Number(e.target.value) * 100)))
                }
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </label>

            <div className="rounded-2xl border border-border bg-muted/30 p-3 text-sm">
              <Row label={`Huur · ${days} dag(en)`} value={fmtEuro(rental)} />
              <Row label="Servicefee (5%)" value={fmtEuro(service)} />
              <Row label="Borg (wordt terugbetaald)" value={fmtEuro(deposit)} muted />
              <div className="mt-2 flex items-center justify-between border-t border-border pt-2 font-semibold">
                <span>Totaal nu betalen</span>
                <span>{fmtEuro(total)}</span>
              </div>
            </div>

            {error ? (
              <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {error}
              </div>
            ) : null}

            <button
              disabled={loading}
              onClick={start}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-soft hover:opacity-90 disabled:opacity-60"
            >
              <IconLoop size={14} />
              {loading ? "Bezig..." : "Ga naar betaling"}
            </button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border">
            <EmbeddedCheckoutProvider stripe={getStripe()} options={options!}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${muted ? "text-muted-foreground" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
